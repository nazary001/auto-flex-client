import type { MetadataRoute } from "next";
import { site } from "@/lib/site";

const privatePaths = ["/api/", "/admin", "/account", "/favorites", "/search"];
const purchasePaths = ["/cart", "/checkout"];
/**
 * Crawl-budget rules for "*":
 * - `_rsc` is the client router's payload parameter (Next appends it last, after `?` or `&`, and writes a bare
 *   `_rsc` without `=` when the hash is empty), so these requests are not pages and only eat crawl budget;
 * - `category` on `/avto/<make>/<model>` is a facet: every combination is `noindex, follow` with the canonical on
 *   the bare model page (src/lib/seo/listing-metadata.ts), so crawling it is wasted.
 * The patterns match only the exact parameter names (`?subcategory=` and the like stay crawlable).
 */
const crawlWastePaths = ["/*?_rsc", "/*&_rsc", "/*?category=", "/*&category="];

/**
 * Allow crawling of all content; keep cart, checkout, account, search tools, the back office, router payloads and
 * vehicle-category facets out of the crawl. Storebot-Google (Merchant Center) must reach cart and checkout to
 * verify the shop, and a named group replaces "*" for that bot, so it repeats the private disallows and is not
 * affected by the crawl-budget rules.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [...privatePaths, ...purchasePaths, ...crawlWastePaths],
      },
      {
        userAgent: "Storebot-Google",
        allow: "/",
        disallow: privatePaths,
      },
    ],
    // No "Host:" line: only Yandex ever read it, and Search Console reports it as a rule Googlebot ignores
    sitemap: `${site.url}/sitemap.xml`,
  };
}
