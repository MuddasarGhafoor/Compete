import "server-only";
import nodemailer from "nodemailer";
import { siteUrl } from "@/lib/site";

/*
 * Emails go out through a Gmail account: GMAIL_USER plus a Google "app password" (not the
 * normal password) in GMAIL_APP_PASSWORD. Without them, development prints the link in the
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

/** The "Forgot password" email. The link works once, for one hour. */
export async function sendPasswordResetEmail({ to, name, token }: { to: string; name: string; token: string }) {
  const url = `${siteUrl}/reset-password?token=${encodeURIComponent(token)}`;
  const firstName = name.trim().split(/\s+/)[0] || "there";

  await sendEmail({
    to,
    subject: "Reset your Compete password",
    text: [
      `Hi ${firstName},`,
      "Someone asked to reset the password of your Compete account. To choose a new one, open this link:",
      url,
      "The link works once, for the next hour. If this wasn't you, ignore this email and your password stays the same.",
    ].join("\n\n"),
    // Inline styles and hard-coded colors: email apps don't load stylesheets.
    html: `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:32px 16px;background:#faf8f5;color:#2b2723;font-family:-apple-system,'Segoe UI',Roboto,Arial,sans-serif;font-size:16px;line-height:1.6">
    <div style="max-width:480px;margin:0 auto;padding:32px;background:#ffffff;border:1px solid #e4e0da;border-radius:14px">
      <p style="margin:0 0 24px;font-weight:600;font-size:18px">Compete</p>
      <p style="margin:0 0 16px">Hi ${escapeHtml(firstName)},</p>
      <p style="margin:0 0 24px">Someone asked to reset the password of your Compete account. Choose a new one here:</p>
      <p style="margin:0 0 24px"><a href="${url}" style="display:inline-block;padding:11px 20px;background:#2f6049;color:#ffffff;border-radius:10px;text-decoration:none;font-weight:500">Choose a new password</a></p>
      <p style="margin:0;color:#6f6962;font-size:14px">The link works once, for the next hour. If this wasn't you, ignore this email and your password stays the same.</p>
    </div>
  </body>
</html>`,
  });
}
