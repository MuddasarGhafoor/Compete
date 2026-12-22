import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";

/** The public pages. Everything else needs an account. */
export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/faq", "/sign-in", "/sign-up"].map((path) => ({ url: `${siteUrl}${path}` }));
}
