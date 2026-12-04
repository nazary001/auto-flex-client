import type { MetadataRoute } from "next";
import { site } from "@/lib/site";

const privatePaths = ["/api/", "/admin", "/account", "/favorites", "/search"];
const purchasePaths = ["/cart", "/checkout"];

/**
 * Allow crawling of all content; keep cart, checkout, account, search tools and the back office out of the index.
 * Storebot-Google (Merchant Center) must reach cart and checkout to verify the shop, and a named group
 * replaces "*" for that bot, so it repeats the other disallows.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [...privatePaths, ...purchasePaths],
      },
      {
        userAgent: "Storebot-Google",
        allow: "/",
        disallow: privatePaths,
      },
    ],
    sitemap: `${site.url}/sitemap.xml`,
    host: new URL(site.url).host,
  };
}
