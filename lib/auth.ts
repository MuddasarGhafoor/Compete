import "server-only";
import { betterAuth, type BetterAuthPlugin, type GenericEndpointContext, type SocialProviders } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { after } from "next/server";
import { APIError, createAuthEndpoint, createAuthMiddleware, getIP, getSessionFromCtx, isAPIError, sessionMiddleware } from "better-auth/api";
import { setSessionCookie } from "better-auth/cookies";
import { nextCookies } from "better-auth/next-js";
import { emailOTP } from "better-auth/plugins/email-otp";
import { sendAccountExistsEmail, sendPasswordResetEmail, sendVerificationCodeEmail } from "@/lib/email";
import { isGoogleReady } from "@/lib/google";
import { prisma } from "@/lib/prisma";
import { clearConfirmTries, clearSignInTries, enforceLimits, limits } from "@/lib/rate-limit";
import { siteUrl } from "@/lib/site";
import { removeUnfinishedSignUps } from "@/lib/unfinished-sign-ups";
import { nameError, normalizeUsername, usernameError } from "@/lib/validation";

/**
 * PIN lock support: `auth.api.lockSession({ headers })` / `auth.api.unlockSession({ headers })`
 * mark the current session locked or unlocked and rewrite the signed session cookie in the same
 * step (one database write, no re-read). Server-only: they have no URL, so a browser can't call
 * them to skip the lock.
 */
function setLockedEndpoint(locked: boolean) {
  return createAuthEndpoint.serverOnly({ method: "POST", use: [sessionMiddleware] }, async (ctx) => {
    const { session, user } = ctx.context.session;
    const updated = await ctx.context.internalAdapter.updateSession(session.token, { locked, updatedAt: new Date() });
    await setSessionCookie(ctx, { session: updated ?? { ...session, locked }, user });
    return ctx.json({ locked });
  });
}

const sessionLock = () =>
  ({
    id: "session-lock",
    endpoints: { lockSession: setLockedEndpoint(true), unlockSession: setLockedEndpoint(false) },
  }) satisfies BetterAuthPlugin;

const readEmail = (body: unknown) => {
  const email = (body as { email?: unknown } | undefined)?.email;
  return typeof email === "string" ? email.trim().toLowerCase() : "";
};

/** Limits how often someone can try. Hooks run for our Server Actions and for /api/auth URLs. */
const limitTries = createAuthMiddleware(async (ctx) => {
  const ip = (ctx.headers && getIP(ctx.headers, ctx.context.options)) || "unknown";
  switch (ctx.path) {
    case "/sign-in/email":
      return enforceLimits(limits.signIn(readEmail(ctx.body), ip));
    case "/sign-up/email":
      await enforceLimits(limits.signUp(readEmail(ctx.body), ip));
      return removeUnfinishedSignUps(readEmail(ctx.body));
    case "/email-otp/send-verification-otp":
      return enforceLimits(limits.sendCode(readEmail(ctx.body), ip));
    case "/email-otp/verify-email":
      return enforceLimits(limits.verifyCode(ip));
    case "/request-password-reset":
      return enforceLimits(limits.requestReset(readEmail(ctx.body), ip));
    case "/reset-password":
      return enforceLimits(limits.resetPassword(ip));
    case "/change-password":
    case "/delete-user": {
      const session = await getSessionFromCtx(ctx);
      if (session) await enforceLimits(limits.confirmPassword(session.user.id));
    }
  }
});

/** A right password clears the wrong ones before it. */
const forgetTries = createAuthMiddleware(async (ctx) => {
  if (isAPIError(ctx.context.returned)) return;
  if (ctx.path === "/sign-in/email") await clearSignInTries(readEmail(ctx.body));
  if (ctx.path === "/change-password") {
    const session = ctx.context.newSession ?? ctx.context.session;
    if (session) await clearConfirmTries(session.user.id);
  }
});

/** The same name and username rules as the forms, for anything that reaches Better Auth directly. */
async function checkUser<T extends { name?: string } & Record<string, unknown>>(user: T) {
  const data: { name?: string; username?: string } = {};
  if (typeof user.name === "string") {
    data.name = user.name.trim();
    const invalid = nameError(data.name);
    if (invalid) throw new APIError("BAD_REQUEST", { message: invalid });
  }
  if (typeof user.username === "string") {
    data.username = normalizeUsername(user.username);
    const invalid = usernameError(data.username);
    if (invalid) throw new APIError("BAD_REQUEST", { message: invalid });
  }
  return { data: { ...user, ...data } };
}

/** Google names can be empty or very long; ours are 2 to 50 characters (people can change it on /welcome). */
function nameFromGoogle(name: string | undefined, email: string) {
  const options = [name?.trim().slice(0, 50).trim(), email.split("@")[0].slice(0, 50)];
  return options.find((option) => option && !nameError(option)) ?? "New member";
}

/** Google signs in with one click on a shared device, so a session locked with the PIN stays locked. */
async function keepLock<T extends { userId: string }>(session: T, ctx: GenericEndpointContext | null) {
  if (!ctx?.path?.startsWith("/callback") && ctx?.path !== "/sign-in/social") return;
  const current = await getSessionFromCtx(ctx).catch(() => null);
  if (current?.user.id !== session.userId || !current.session.locked) return;
  return { data: { ...session, locked: true } };
}

const googleProvider: SocialProviders = {
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID ?? "",
    clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
    prompt: "select_account",
    // Google has checked nearly every address; the few it hasn't can't sign in this way.
    requireEmailVerification: true,
    // Runs once Google has confirmed who it is, right before the account is looked up.
    mapProfileToUser: async (profile) => {
      const email = profile.email.toLowerCase();
      if (profile.email_verified) await removeUnfinishedSignUps(email);
      return { name: nameFromGoogle(profile.name, email), image: undefined };
    },
  },
};

// Reads BETTER_AUTH_SECRET and BETTER_AUTH_URL from the environment.
export const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    // New accounts open after entering the emailed code: app/(auth)/verify-email
    requireEmailVerification: true,
    // The sign-up page says the same thing for an email that already has an account; its owner gets this.
    onExistingUserSignUp: async ({ user }) => {
      await sendAccountExistsEmail({ to: user.email, name: user.name }).catch((error) =>
        console.error("[email] Could not send the 'you already have an account' email.", error),
      );
    },
    // "Forgot password": app/(auth)/forgot-password and reset-password
    resetPasswordTokenExpiresIn: 60 * 60,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, token }) => {
      await sendPasswordResetEmail({ to: user.email, name: user.name, token }).catch((error) =>
        console.error("[email] Could not send the password reset email.", error),
      );
    },
    onPasswordReset: async ({ user }) => {
      await clearSignInTries(user.email.toLowerCase());
      // The link came by email, so this also proves the address is theirs.
      if (!user.emailVerified) await prisma.user.update({ where: { id: user.id }, data: { emailVerified: true } });
    },
  },
  emailVerification: { autoSignInAfterVerification: true },
  socialProviders: isGoogleReady ? googleProvider : {},
  // Same email = same account, but only when both sides are verified (Better Auth's default).
  account: { encryptOAuthTokens: true },
  onAPIError: { errorURL: `${siteUrl}/sign-in` },
  // No URLs for these: profile changes go through app/actions/profile.ts, which also respects the PIN
  // lock, and email codes through app/actions/auth.ts, which checks whose sign-up it was.
  disabledPaths: [
    "/update-user",
    "/email-otp/send-verification-otp",
    "/email-otp/check-verification-otp",
    "/email-otp/verify-email",
    "/email-otp/request-password-reset",
    "/email-otp/reset-password",
    "/email-otp/request-email-change",
    "/email-otp/change-email",
    "/sign-in/email-otp",
    "/forget-password/email-otp",
  ],
  hooks: { before: limitTries, after: forgetTries },
  databaseHooks: {
    user: { create: { before: checkUser }, update: { before: checkUser } },
    session: { create: { before: keepLock } },
  },
  advanced: {
    // Emails are sent after the response, so its speed doesn't reveal whether an account exists.
    backgroundTasks: { handler: (task) => after(() => task) },
  },
  user: {
    // Extra columns on the user table (see prisma/schema.prisma).
    additionalFields: {
      username: { type: "string", required: false, input: true },
      timezone: { type: "string", required: false, input: true },
    },
    deleteUser: { enabled: true },
  },
  session: {
    additionalFields: {
      // PIN lock (see app/actions/lock.ts). Set by the server only (sessionLock plugin).
      locked: { type: "boolean", required: false, defaultValue: false, input: false },
    },
    // Keep a signed copy of the session in a cookie so most requests skip the database.
    // Actions that change user data call refreshSessionData() (lib/session.ts) to update it at once.
    cookieCache: { enabled: true, maxAge: 5 * 60 },
  },
  // nextCookies lets Server Actions set and clear the session cookie. Must be the last plugin.
  plugins: [
    sessionLock(),
    emailOTP({
      otpLength: 6,
      expiresIn: 15 * 60,
      allowedAttempts: 5,
      storeOTP: "hashed",
      disableSignUp: true,
      sendVerificationOTP: async ({ email, otp }) => {
        await sendVerificationCodeEmail({ to: email, code: otp }).catch((error) =>
          console.error("[email] Could not send the verification code.", error),
        );
      },
    }),
    nextCookies(),
  ],
});
