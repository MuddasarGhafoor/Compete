import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Signed-in pages (they'd only redirect to sign-in) and addresses that aren't pages
      disallow: ["/api/", "/today", "/habits", "/gym", "/progress", "/leaderboard", "/friends", "/challenges", "/settings", "/welcome", "/verify-email"],
    },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
