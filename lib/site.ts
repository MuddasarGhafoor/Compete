/** The site's public address (no trailing slash): used for link previews, the sitemap and links in emails. */
export const siteUrl = (process.env.BETTER_AUTH_URL ?? "http://localhost:3000").replace(/\/+$/, "");
