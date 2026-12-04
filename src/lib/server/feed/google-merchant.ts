import type { Filter } from "mongodb";
import { googleProductCategory } from "@/lib/seo/google-category";
import {
  backorderDate,
  cleanText,
  MAX_MERCHANT_IMAGES,
  merchantAvailability,
  merchantBrand,
  merchantCondition,
  merchantDescription,
  merchantImages,
  merchantPrices,
  merchantTitle,
  productTypePath,
  productUrl,
} from "@/lib/seo/merchant";
import { site } from "@/lib/site";
import { getTaxonomy } from "@/lib/server/catalog/taxonomy-cache";
import { getDb } from "@/lib/server/db/client";
import { cols, type ProductDoc } from "@/lib/server/db/collections";

/*
 * Google Merchant Center product feed: RSS 2.0 with the g: namespace, streamed straight from a MongoDB
 * cursor so ~87 000 products never sit in memory at once. Texts, prices, availability and images come
 * from the same helpers as the product page JSON-LD, because Google cross-checks the feed against it.
 */

/** Only what a buyer can open and Google can show: visible, priced, with at least one photo */
export const GOOGLE_FEED_FILTER: Filter<ProductDoc> = { hidden: false, price: { $gt: 0 }, "images.0": { $exists: true } };

export const GOOGLE_FEED_PROJECTION = {
  _id: 1,
  slug: 1,
  name: 1,
  brandName: 1,
  categoryId: 1,
  categoryName: 1,
  groupId: 1,
  price: 1,
  oldPrice: 1,
  stock: 1,
  deliveryDays: 1,
  description: 1,
  shortDescription: 1,
  // A few spares for invalid or duplicate URLs; some variant unions carry 100+ photos
  images: { $slice: MAX_MERCHANT_IMAGES + 4 },
} as const;

export type FeedProductDoc = Pick<
  ProductDoc,
  "_id" | "slug" | "name" | "brandName" | "categoryId" | "categoryName" | "groupId" | "price" | "oldPrice" | "stock" | "deliveryDays" | "description" | "shortDescription" | "images"
>;

export interface FeedItemContext {
  /** Name of the product's top-level category (first step of g:product_type) */
  groupName?: string;
  /** Reference time for g:availability_date */
  now: Date;
}

/** Flush the item buffer at about this many characters: fewer, larger chunks stream and gzip faster */
const CHUNK_CHARS = 64 * 1024;

const XML_ENTITIES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" };
const XML_SPECIAL = /[&<>"']/;
const XML_SPECIAL_ALL = /[&<>"']/g;

/**
 * Escapes text for an XML element. Expects cleanText() output (no characters illegal in XML 1.0);
 * lone UTF-16 surrogates, which cleanText() keeps, become U+FFFD so the UTF-8 output stays valid.
 */
export function escapeXml(text: string): string {
  const wellFormed = text.isWellFormed() ? text : text.toWellFormed();
  // Most values contain nothing to escape: a test is cheaper than a replace with a callback
  return XML_SPECIAL.test(wellFormed) ? wellFormed.replace(XML_SPECIAL_ALL, (char) => XML_ENTITIES[char]) : wellFormed;
}

/** "1460.00 UAH" — Merchant Center price format */
export function formatFeedPrice(uah: number): string {
  return `${uah.toFixed(2)} UAH`;
}

function element(name: string, value: string): string {
  return `<g:${name}>${escapeXml(value)}</g:${name}>\n`;
}

/** One <item> of the feed, or null when Google would reject the product (no photo, no price, no name or link) */
export function googleFeedItemXml(doc: FeedProductDoc, ctx: FeedItemContext): string | null {
  if (!(doc.price > 0)) return null;
  const id = cleanText(doc._id);
  const slug = cleanText(doc.slug);
  const title = merchantTitle(doc.name);
  if (!id || !slug || !title) return null;
  const images = merchantImages(doc.images);
  if (images.length === 0) return null;

  let xml = "<item>\n";
  // The product id, not the supplier sku: one sku is shared by many products
  xml += element("id", id);
  xml += element("title", title);
  xml += element("description", merchantDescription({ name: doc.name, shortDescription: doc.shortDescription, description: doc.description }));
  xml += element("link", productUrl(slug));
  xml += element("image_link", images[0]);
  for (let i = 1; i < images.length; i++) xml += element("additional_image_link", images[i]);

  const availability = merchantAvailability(doc.stock);
  xml += element("availability", availability);
  // Google rejects backorder without the date the product becomes available
  if (availability === "backorder") xml += element("availability_date", `${backorderDate(doc.deliveryDays, ctx.now)}T00:00Z`);

  const prices = merchantPrices(doc);
  xml += element("price", formatFeedPrice(prices.regular));
  if (prices.sale !== null) xml += element("sale_price", formatFeedPrice(prices.sale));

  const brand = merchantBrand(doc.brandName);
  if (brand) xml += element("brand", brand);
  // No GTINs or manufacturer part numbers in the catalog; the supplier sku is not an MPN
  xml += element("identifier_exists", "no");
  xml += element("condition", merchantCondition(doc.name));
  xml += element("google_product_category", String(googleProductCategory(doc.groupId, doc.categoryId)));
  const productType = productTypePath(ctx.groupName, doc.categoryName);
  if (productType) xml += element("product_type", productType);
  return `${xml}</item>\n`;
}

/** XML declaration and channel preamble */
export function googleFeedHeader(): string {
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">\n' +
    "<channel>\n" +
    `<title>${escapeXml(cleanText(site.name))}</title>\n` +
    `<link>${escapeXml(site.url)}</link>\n` +
    `<description>${escapeXml(cleanText(site.tagline))}</description>\n`
  );
}

export const GOOGLE_FEED_FOOTER = "</channel>\n</rss>\n";

export interface GoogleFeedOptions {
  /** Stop after this many products (smoke tests) */
  limit?: number;
  now?: Date;
}

/**
 * The whole feed as ~64 KB text chunks. The closing tags are emitted only after the last product: if
 * anything fails mid-way the error propagates and the file stays unterminated, so Google rejects the
 * fetch instead of silently importing a truncated catalog. The cursor is closed even when the consumer
 * stops early.
 */
export async function* googleFeedChunks(options: GoogleFeedOptions = {}): AsyncGenerator<string, void, undefined> {
  const now = options.now ?? new Date();
  const [db, taxonomy] = await Promise.all([getDb(), getTaxonomy()]);
  const groupNames = taxonomy.categoryById;
  yield googleFeedHeader();

  // Walk the immutable _id index. The other indexes that match the filter contain fields the nightly
  // sync rewrites (stock rank, price, popularity); a product whose key moves during the scan would be
  // read twice or skipped, i.e. a duplicate g:id or a product missing from that day's fetch.
  const cursor = cols(db)
    .products.find<FeedProductDoc>(GOOGLE_FEED_FILTER, { projection: GOOGLE_FEED_PROJECTION, sort: { _id: 1 }, hint: { _id: 1 } })
    .batchSize(1000);
  if (options.limit) cursor.limit(options.limit);
  try {
    let parts: string[] = [];
    let size = 0;
    // One await per server batch instead of one per document
    while (await cursor.hasNext()) {
      for (const doc of cursor.readBufferedDocuments()) {
        const item = googleFeedItemXml(doc, { groupName: doc.groupId ? groupNames.get(doc.groupId)?.name : undefined, now });
        if (!item) continue;
        parts.push(item);
        size += item.length;
        if (size >= CHUNK_CHARS) {
          yield parts.join("");
          parts = [];
          size = 0;
        }
      }
    }
    if (parts.length > 0) yield parts.join("");
  } finally {
    await cursor.close();
  }
  yield GOOGLE_FEED_FOOTER;
}
