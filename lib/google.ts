import "server-only";

/** Google sign-in needs GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET (see .env.example). */
export const isGoogleReady = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

/** Without the keys, development still shows the button (it says what's missing); the live site hides it. */
export const showGoogle = isGoogleReady || process.env.NODE_ENV === "development";
