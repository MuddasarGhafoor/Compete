"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { APIError } from "better-auth/api";
import { auth } from "@/lib/auth";
import { safeTimeZone } from "@/lib/dates";
import { endDevLogin } from "@/lib/dev-auth"; // dev-login
import { isGoogleReady } from "@/lib/google";
import { prisma } from "@/lib/prisma";
import { refreshSessionData, requireUser } from "@/lib/session";
import { clearPendingEmail, getPendingEmail, setPendingEmail } from "@/lib/unfinished-sign-ups";
import { nameError, normalizeUsername, usernameError } from "@/lib/validation";

export type AuthFormState = {
  error?: string;
  // Echoed back so the form keeps what the user typed after an error.
  fields?: { name?: string; email?: string; username?: string };
};

function readText(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function toErrorMessage(error: unknown) {
  if (error instanceof APIError && error.message) return error.message;
  console.error(error);
  return "Something went wrong. Please try again.";
}

/** The browser's timezone from the hidden field; used for "today" in the user's timezone. */
function readTimezone(formData: FormData) {
  const detected = readText(formData, "timezone");
  return safeTimeZone(detected) === detected ? detected : undefined;
}

/** Emails a new code if this account still needs one (called after the response, or by "Send a new code"). */
async function sendCode(email: string, requestHeaders: Headers) {
  const user = await prisma.user.findUnique({ where: { email }, select: { emailVerified: true } });
  if (!user || user.emailVerified) return;
  await auth.api.sendVerificationOTP({ body: { email, type: "email-verification" }, headers: requestHeaders });
}

function sendCodeLater(email: string, requestHeaders: Headers) {
  after(() => sendCode(email, requestHeaders).catch((error) => console.error("[email] No code was sent.", error)));
}

export async function signUp(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const name = readText(formData, "name");
  const username = normalizeUsername(readText(formData, "username"));
  const email = readText(formData, "email").toLowerCase();
  const password = String(formData.get("password") ?? "");
  const timezone = readTimezone(formData);
  const fields = { name, email, username };

  const invalidName = nameError(name);
  if (invalidName) {
    return { error: invalidName, fields };
  }
  const invalidUsername = usernameError(username);
  if (invalidUsername) {
    return { error: invalidUsername, fields };
  }
  if (!email.includes("@")) {
    return { error: "Please enter a valid email address.", fields };
  }
  if (password.length < 8) {
    return { error: "Password must be at least 8 characters.", fields };
  }
  // Their own unfinished sign-up doesn't count: this one replaces it.
  const taken = await prisma.user.findFirst({
    where: { username, NOT: { email, emailVerified: false } },
    select: { id: true },
  });
  if (taken) return { error: "That username is taken. Try another.", fields };

  const requestHeaders = await headers();
  try {
    // For an email that already has an account, this answers the same (with a made-up id).
    const { user } = await auth.api.signUpEmail({
      body: { name, email, password, username, timezone },
      headers: requestHeaders,
    });
    await setPendingEmail({ id: user.id, email });
  } catch (error) {
    return { error: toErrorMessage(error), fields };
  }
  sendCodeLater(email, requestHeaders);

  // redirect() throws, so it stays outside the try/catch.
  redirect("/verify-email");
}

export async function signIn(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const email = readText(formData, "email").toLowerCase();
  const password = String(formData.get("password") ?? "");
  const fields = { email };

  if (!email || !password) {
    return { error: "Please enter your email and password.", fields };
  }

  const requestHeaders = await headers();
  let unverified = false;
  try {
    await auth.api.signInEmail({ body: { email, password }, headers: requestHeaders });
  } catch (error) {
    // The password is right, but they never entered the code from their sign-up.
    unverified = error instanceof APIError && error.body?.code === "EMAIL_NOT_VERIFIED";
    if (!unverified) return { error: toErrorMessage(error), fields };
  }

  if (unverified) {
    const user = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (!user) return { error: "Something went wrong. Please try again.", fields };
    await setPendingEmail({ id: user.id, email });
    sendCodeLater(email, requestHeaders);
    redirect("/verify-email");
  }
  redirect("/today");
}

export type GoogleState = { error?: string };

/** Opens Google's page. Google sends people back to /api/auth/callback/google, which signs them in. */
export async function signInWithGoogle(): Promise<GoogleState> {
  if (!isGoogleReady) {
    return { error: "Google sign-in isn't set up yet: GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are missing in .env." };
  }

  let url: string | undefined;
  try {
    const result = await auth.api.signInSocial({
      body: {
        provider: "google",
        callbackURL: "/today",
        newUserCallbackURL: "/welcome",
        errorCallbackURL: "/sign-in",
      },
      headers: await headers(),
    });
    url = result.url;
  } catch (error) {
    return { error: toErrorMessage(error) };
  }
  if (!url) return { error: "Something went wrong. Please try again." };
  redirect(url);
}

export type VerifyEmailState = { error?: string };

const WRONG_CODE = "That code isn't right or has expired. Check the newest email, or send a new code.";

/** Checks the 6-digit code from the email, opens the account and signs in. */
export async function verifyEmail(_prev: VerifyEmailState, formData: FormData): Promise<VerifyEmailState> {
  const pending = await getPendingEmail();
  if (!pending) redirect("/sign-up");
  const otp = readText(formData, "code").replace(/\s/g, "");
  if (!/^\d{6}$/.test(otp)) return { error: "Enter the 6 digits from the email." };

  // The code only opens the account this browser signed up for (see lib/unfinished-sign-ups.ts).
  const user = await prisma.user.findUnique({ where: { email: pending.email }, select: { id: true } });
  if (user?.id !== pending.id) return { error: WRONG_CODE };

  let signedIn = false;
  try {
    const result = await auth.api.verifyEmailOTP({ body: { email: pending.email, otp }, headers: await headers() });
    signedIn = Boolean(result.token);
  } catch (error) {
    const code = error instanceof APIError ? error.body?.code : undefined;
    if (code === "INVALID_OTP" || code === "OTP_EXPIRED") return { error: WRONG_CODE };
    if (code === "TOO_MANY_ATTEMPTS") return { error: "Too many wrong tries with this code. Send a new one." };
    return { error: toErrorMessage(error) };
  }
  await clearPendingEmail();
  redirect(signedIn ? "/today" : "/sign-in");
}

export type ResendState = { error?: string; sentAt?: number };

export async function resendCode(): Promise<ResendState> {
  const pending = await getPendingEmail();
  if (!pending) redirect("/sign-up");
  try {
    await sendCode(pending.email, await headers());
  } catch (error) {
    return { error: toErrorMessage(error) };
  }
  return { sentAt: Date.now() };
}

/** Saves the name and username of someone new from Google, who starts without a username. */
export async function finishWelcome(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const user = await requireUser();
  if (user.locked) redirect("/");
  if (user.username) redirect("/today");

  const name = readText(formData, "name");
  const username = normalizeUsername(readText(formData, "username"));
  const timezone = user.timezone ?? readTimezone(formData);
  const fields = { name, username };

  const invalid = nameError(name) ?? usernameError(username);
  if (invalid) return { error: invalid, fields };
  if (await prisma.user.findUnique({ where: { username }, select: { id: true } })) {
    return { error: "That username is taken. Try another.", fields };
  }

  try {
    await prisma.user.update({ where: { id: user.id }, data: { name, username, timezone } });
  } catch (error) {
    // Someone else took it a moment ago.
    if ((error as { code?: string }).code === "P2002") return { error: "That username is taken. Try another.", fields };
    return { error: toErrorMessage(error), fields };
  }
  await refreshSessionData(user.id);
  redirect("/today");
}

export type ForgotPasswordState = { error?: string; email?: string; sent?: boolean };

/** Emails a reset link. Says the same thing whether or not the account exists. */
export async function requestPasswordReset(
  _prev: ForgotPasswordState,
  formData: FormData,
): Promise<ForgotPasswordState> {
  const email = readText(formData, "email").toLowerCase();
  if (!email.includes("@")) return { error: "Please enter a valid email address.", email };

  try {
    await auth.api.requestPasswordReset({ body: { email }, headers: await headers() });
  } catch (error) {
    return { error: toErrorMessage(error), email };
  }
  return { sent: true, email };
}

export type ResetPasswordState = { error?: string; expired?: boolean };

/** Saves the new password (signs out every device), then goes to the sign-in page. */
export async function resetPassword(
  _prev: ResetPasswordState,
  formData: FormData,
): Promise<ResetPasswordState> {
  const token = readText(formData, "token");
  const newPassword = String(formData.get("password") ?? "");
  if (newPassword.length < 8) return { error: "Password must be at least 8 characters." };
  if (newPassword !== String(formData.get("confirm") ?? "")) return { error: "The passwords don't match." };

  try {
    await auth.api.resetPassword({ body: { token, newPassword }, headers: await headers() });
  } catch (error) {
    if (error instanceof APIError && error.body?.code === "INVALID_TOKEN") return { expired: true };
    return { error: toErrorMessage(error) };
  }
  redirect("/sign-in?reason=reset");
}

export async function signOut() {
  const requestHeaders = await headers();
  try {
    await auth.api.signOut({ headers: requestHeaders });
  } catch (error) {
    // Nothing to sign out of (no real session); just leave.
    console.warn("Sign out skipped:", error);
  }
  await endDevLogin(); // dev-login
  redirect("/sign-in");
}
