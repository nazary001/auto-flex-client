import { site } from "@/lib/site";
import type { StockStatus } from "@/lib/types";

/*
 * Rules shared by everything that describes a product to Google: the Product JSON-LD on the product
 * page and the Merchant Center feed. Google cross-checks the feed against the landing page, so both
 * must derive availability, price, images and texts from the same functions.
 *
 * Pure and dependency-free (no database, no Next.js APIs).
 */

/** Merchant Center accepts one main image and up to 10 additional ones */
export const MAX_MERCHANT_IMAGES = 11;
/** Merchant Center limits */
export const MAX_TITLE_LENGTH = 150;
export const MAX_DESCRIPTION_LENGTH = 5000;
/** Brands that stand for «unknown manufacturer» — Google forbids placeholder brand names */
const PLACEHOLDER_BRANDS = new Set(["інші виробники", "інше", "no name", "noname", "без бренду"]);

export type MerchantAvailability = "in_stock" | "out_of_stock" | "backorder";

/**
 * Feed value for a stock status. «Під замовлення» (the supplier has the item on the way) is a back
 * order for Google: it is a released product that ships later, not a pre-release.
 */
export function merchantAvailability(stock: StockStatus): MerchantAvailability {
  switch (stock) {
    case "in_stock":
    case "low_stock":
      return "in_stock";
    case "preorder":
      return "backorder";
    default:
      return "out_of_stock";
  }
}

const SCHEMA_AVAILABILITY: Record<StockStatus, string> = {
  in_stock: "https://schema.org/InStock",
  low_stock: "https://schema.org/InStock",
  preorder: "https://schema.org/BackOrder",
  out_of_stock: "https://schema.org/OutOfStock",
};

/** schema.org ItemAvailability URL that says the same as merchantAvailability() */
export function schemaAvailability(stock: StockStatus): string {
  return SCHEMA_AVAILABILITY[stock] ?? SCHEMA_AVAILABILITY.out_of_stock;
}

/** Canonical absolute URL of a product page (catalog slugs are [a-z0-9-]; anything else is percent-encoded) */
export function productUrl(slug: string): string {
  return `${site.url}/product/${encodeURIComponent(slug)}`;
}

/**
 * Absolute, percent-encoded http(s) URL or null. Supplier photo paths contain spaces and Cyrillic
 * letters; the WHATWG URL parser encodes them and leaves already-encoded sequences alone.
 */
export function normalizeImageUrl(raw: string | undefined | null): string | null {
  if (!raw) return null;
  const value = raw.trim();
  if (!value) return null;
  try {
    const url = new URL(value, site.url);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return url.href;
  } catch {
    return null;
  }
}

/** Product photos for Google: valid, encoded, de-duplicated, main photo first, at most `max` */
export function merchantImages(images: readonly string[] | undefined, max = MAX_MERCHANT_IMAGES): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of images ?? []) {
    const url = normalizeImageUrl(raw);
    if (!url || seen.has(url)) continue;
    seen.add(url);
    out.push(url);
    if (out.length >= max) break;
  }
  return out;
}

/** Collapses whitespace and strips control characters that are illegal in XML 1.0 and useless in JSON-LD */
export function cleanText(text: string | undefined | null): string {
  if (!text) return "";
  return text
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\uFFFE\uFFFF]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Cuts at a word boundary and adds an ellipsis; never returns more than `max` characters */
export function truncateText(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const atWord = cut.replace(/\s+\S*$/, "");
  return `${(atWord.length >= max * 0.6 ? atWord : cut).trimEnd()}…`;
}

/** Product title for Google (≤ 150 characters) */
export function merchantTitle(name: string): string {
  return truncateText(cleanText(name), MAX_TITLE_LENGTH);
}

/**
 * Product description for Google: the full description paragraphs as plain text, falling back to the
 * short description and then to the name (Google requires a non-empty description).
 */
export function merchantDescription(product: { name: string; shortDescription?: string; description?: readonly string[] }): string {
  const full = cleanText((product.description ?? []).join(" "));
  const text = full || cleanText(product.shortDescription) || cleanText(product.name);
  return truncateText(text, MAX_DESCRIPTION_LENGTH);
}

/** Brand name for Google, or null when the catalog only knows a placeholder */
export function merchantBrand(brandName: string | undefined | null): string | null {
  const name = cleanText(brandName);
  if (!name || PLACEHOLDER_BRANDS.has(name.toLowerCase())) return null;
  return truncateText(name, 70);
}

/** «Килимки > Килимки EVA» — the shop's own category path (g:product_type / Product.category text) */
export function productTypePath(groupName: string | undefined | null, categoryName: string | undefined | null): string | null {
  const parts = [cleanText(groupName), cleanText(categoryName)].filter(Boolean);
  const unique = parts.filter((part, index) => parts.indexOf(part) === index);
  return unique.length ? unique.join(" > ") : null;
}

/**
 * Prices as Google wants them. `price` is what the buyer pays now; during a sale the catalog also has
 * `oldPrice` (the regular price), which Google expects as the main price with the current one as sale price.
 */
export function merchantPrices(product: { price: number; oldPrice?: number }): { regular: number; sale: number | null } {
  const onSale = typeof product.oldPrice === "number" && product.oldPrice > product.price && product.price > 0;
  return onSale ? { regular: product.oldPrice as number, sale: product.price } : { regular: product.price, sale: null };
}

/** Date (YYYY-MM-DD, UTC) by which a back-ordered product ships: today + the longest supplier lead time */
export function backorderDate(deliveryDays: readonly [number, number] | undefined, now: Date = new Date()): string {
  const days = Math.min(Math.max(Math.round(deliveryDays?.[1] ?? 14), 1), 180);
  return new Date(now.getTime() + days * 86_400_000).toISOString().slice(0, 10);
}
