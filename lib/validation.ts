/** Shared input rules (used by forms and Server Actions). */

export const USERNAME_PATTERN = /^[a-z0-9_]{3,20}$/;

export function normalizeUsername(value: string): string {
  return value.trim().replace(/^@/, "").toLowerCase();
}

/** Returns an error message, or null if the username is valid. */
export function usernameError(username: string): string | null {
  if (!USERNAME_PATTERN.test(username)) {
    return "Usernames are 3–20 characters: lowercase letters, numbers and underscores.";
  }
  return null;
}

/** Turns a name into a valid username ("Zoë Kim" -> "zoe_kim", room left for a number), or null if it can't. */
export function usernameFrom(text: string): string | null {
  const username = text
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .slice(0, 16)
    .replace(/^_+|_+$/g, "");
  return usernameError(username) ? null : username;
}

/** Returns an error message, or null if the name is valid. */
export function nameError(name: string): string | null {
  return name.length < 2 || name.length > 50 ? "Your name should be 2–50 characters." : null;
}

export type ActionResult = { ok: true; message?: string } | { ok: false; error: string };

export const fail = (error: string): ActionResult => ({ ok: false, error });
export const ok = (message?: string): ActionResult => ({ ok: true, message });
