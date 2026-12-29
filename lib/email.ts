import "server-only";
import nodemailer from "nodemailer";
import { siteUrl } from "@/lib/site";

/*
 * Emails go out through a Gmail account: GMAIL_USER plus a Google "app password" (not the
 * normal password) in GMAIL_APP_PASSWORD. Without them, development prints the email in the
 * terminal instead, so the flow can still be tried.
 */

type Email = { to: string; subject: string; text: string; html: string };

async function sendEmail(email: Email) {
  const user = process.env.GMAIL_USER;
  // Google shows app passwords in groups of four; the spaces aren't part of them.
  const pass = process.env.GMAIL_APP_PASSWORD?.replace(/\s/g, "");

  if (!user || !pass) {
    if (process.env.NODE_ENV === "development") {
      console.log(`\n[email] Gmail isn't set up, so this was not sent.\nTo: ${email.to}\n${email.text}\n`);
      return;
    }
    throw new Error("Email isn't set up: GMAIL_USER and GMAIL_APP_PASSWORD are missing.");
  }

  const transport = nodemailer.createTransport({ service: "gmail", auth: { user, pass } });
  await transport.sendMail({ from: { name: "Compete", address: user }, ...email });
}

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

const firstNameOf = (name: string) => name.trim().split(/\s+/)[0] || "there";

/** One look for every email. Inline styles and hard-coded colors: email apps don't load stylesheets. */
const layout = (content: string) => `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:32px 16px;background:#faf8f5;color:#2b2723;font-family:-apple-system,'Segoe UI',Roboto,Arial,sans-serif;font-size:16px;line-height:1.6">
    <div style="max-width:480px;margin:0 auto;padding:32px;background:#ffffff;border:1px solid #e4e0da;border-radius:14px">
      <p style="margin:0 0 24px;font-weight:600;font-size:18px">Compete</p>
      ${content}
    </div>
  </body>
</html>`;

const paragraph = (html: string) => `<p style="margin:0 0 24px">${html}</p>`;
const note = (html: string) => `<p style="margin:0;color:#6f6962;font-size:14px">${html}</p>`;
const button = (url: string, label: string) =>
  paragraph(
    `<a href="${url}" style="display:inline-block;padding:11px 20px;background:#2f6049;color:#ffffff;border-radius:10px;text-decoration:none;font-weight:500">${label}</a>`,
  );

/** The "Forgot password" email. The link works once, for one hour. */
export async function sendPasswordResetEmail({ to, name, token }: { to: string; name: string; token: string }) {
  const url = `${siteUrl}/reset-password?token=${encodeURIComponent(token)}`;
  const hi = `Hi ${firstNameOf(name)},`;
  const why = "Someone asked for a new password for your Compete account.";
  const ending =
    "The link works once, for the next hour. If this wasn't you, ignore this email and nothing changes.";

  await sendEmail({
    to,
    subject: "Choose a new Compete password",
    text: [hi, `${why} To choose one, open this link:`, url, ending].join("\n\n"),
    html: layout(
      paragraph(escapeHtml(hi)) + paragraph(`${why} Choose one here:`) + button(url, "Choose a new password") + note(ending),
    ),
  });
}

/** The 6-digit code that finishes a sign-up. */
export async function sendVerificationCodeEmail({ to, code }: { to: string; code: string }) {
  const why = "Enter this code to finish creating your Compete account:";
  const ending =
    "It works for 15 minutes. Never share it. If you didn't sign up for Compete, ignore this email: no account opens without the code.";

  await sendEmail({
    to,
    subject: `${code} is your Compete code`,
    text: [why, code, ending].join("\n\n"),
    html: layout(
      paragraph(why) +
        `<p style="margin:0 0 24px;font-size:32px;font-weight:600;letter-spacing:8px">${code}</p>` +
        note(ending),
    ),
  });
}

/** For someone who signs up with an email that already has an account. */
export async function sendAccountExistsEmail({ to, name }: { to: string; name: string }) {
  const url = `${siteUrl}/sign-in`;
  const hi = `Hi ${firstNameOf(name)},`;
  const why = "Someone tried to create a Compete account with this email, but you already have one.";
  const ending = "Forgot your password? The sign-in page has a link for a new one. If this wasn't you, ignore this email.";

  await sendEmail({
    to,
    subject: "You already have a Compete account",
    text: [hi, `${why} Sign in here:`, url, ending].join("\n\n"),
    html: layout(paragraph(escapeHtml(hi)) + paragraph(why) + button(url, "Sign in") + note(ending)),
  });
}
