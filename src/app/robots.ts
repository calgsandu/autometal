import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site-url";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/catalog", "/ru/catalog"],
      disallow: ["/crm", "/auth", "/api", "/print"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
