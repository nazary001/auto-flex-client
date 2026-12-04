import { countUk, formatPrice } from "@/lib/format";
import { googleProductCategory, GPC_TAXONOMY_URL } from "@/lib/seo/google-category";
import {
  cleanText,
  merchantBrand,
  merchantDescription,
  merchantImages,
  merchantPrices,
  productTypePath,
  productUrl,
  schemaAvailability,
  truncateText,
} from "@/lib/seo/merchant";
import { site } from "@/lib/site";
import type { Product, Review, StockStatus } from "@/lib/types";

/*
 * schema.org JSON-LD builders. Pure functions returning plain objects so the rules Google checks
 * (price, availability, return window, shipping) are unit-tested and stay identical to what the page shows.
 */

type JsonLdObject = Record<string, unknown>;

export const ORGANIZATION_ID = `${site.url}/#organization`;
export const WEBSITE_ID = `${site.url}/#website`;
export const RETURN_POLICY_ID = `${site.url}/#returns-ua`;
export const SHIPPING_SERVICE_ID = `${site.url}/#shipping-ua`;

const CONTEXT = "https://schema.org";
const COUNTRY = site.delivery.country;
const CURRENCY = "UAH";
const RETURN_WINDOW = "https://schema.org/MerchantReturnFiniteReturnWindow";
const RETURN_BY_MAIL = "https://schema.org/ReturnByMail";
const CUSTOMER_PAYS_RETURN = "https://schema.org/ReturnFeesCustomerResponsibility";
const MAX_REVIEWS = 5;
const MAX_META_DESCRIPTION = 160;
const DAY_FORMS: [string, string, string] = ["день", "дні", "днів"];

/** Delivery terms told to Google; defaults to site.delivery, overridable for tests */
export interface DeliveryTerms {
  handlingDays: readonly [number, number];
  transitDays: readonly [number, number];
  flatRateUah: number | null;
}

/** JSON for a <script type="application/ld+json">: "<" escaped so "</script>" in a product name cannot close the tag */
export function serializeJsonLd(data: object | object[]): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

function dayRange([min, max]: readonly [number, number]): JsonLdObject {
  return { "@type": "QuantitativeValue", minValue: min, maxValue: max, unitCode: "DAY" };
}

function servicePeriod(days: readonly [number, number]): JsonLdObject {
  return { "@type": "ServicePeriod", duration: dayRange(days) };
}

function shippingRate(value: number): JsonLdObject {
  return { "@type": "MonetaryAmount", value, currency: CURRENCY };
}

const shippingDestination = { "@type": "DefinedRegion", addressCountry: COUNTRY };

/** Social profiles Google can crawl (messenger deep links such as viber: are not profiles) */
function socialProfiles(): string[] {
  return Object.values(site.socials).filter((url) => /^https?:\/\//.test(url));
}

/** Shop-wide return policy (OnlineStore.hasMerchantReturnPolicy) — mirrors the /povernennia page */
export function organizationReturnPolicyJsonLd(): JsonLdObject {
  return {
    "@type": "MerchantReturnPolicy",
    "@id": RETURN_POLICY_ID,
    applicableCountry: COUNTRY,
    returnPolicyCountry: COUNTRY,
    returnPolicyCategory: RETURN_WINDOW,
    merchantReturnDays: site.returnDays,
    returnMethod: RETURN_BY_MAIL,
    returnFees: CUSTOMER_PAYS_RETURN,
    customerRemorseReturnFees: CUSTOMER_PAYS_RETURN,
    itemDefectReturnFees: "https://schema.org/FreeReturn",
    refundType: "https://schema.org/FullRefund",
    merchantReturnLink: `${site.url}/povernennia`,
  };
}

/** Shop-wide shipping policy (OnlineStore.hasShippingService); the rate is published only when it is fixed */
export function shippingServiceJsonLd(delivery: DeliveryTerms = site.delivery): JsonLdObject {
  return {
    "@type": "ShippingService",
    "@id": SHIPPING_SERVICE_ID,
    name: "Доставка Новою Поштою та Укрпоштою по Україні",
    fulfillmentType: "https://schema.org/FulfillmentTypeDelivery",
    handlingTime: servicePeriod(delivery.handlingDays),
    shippingConditions: {
      "@type": "ShippingConditions",
      shippingDestination,
      transitTime: servicePeriod(delivery.transitDays),
      ...(typeof delivery.flatRateUah === "number" ? { shippingRate: shippingRate(delivery.flatRateUah) } : {}),
    },
  };
}

/**
 * The store as an OnlineStore. Address, tax id and legal name are left out on purpose: site.legal
 * still holds placeholders and Google must not index made-up seller details.
 */
export function organizationJsonLd(delivery: DeliveryTerms = site.delivery): JsonLdObject {
  const telephone = site.phone.href.replace(/^tel:/, "");
  return {
    "@context": CONTEXT,
    "@type": "OnlineStore",
    "@id": ORGANIZATION_ID,
    name: site.name,
    url: `${site.url}/`,
    logo: `${site.url}/logo-512.png`,
    description: site.tagline,
    email: site.email,
    telephone,
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer service",
      telephone,
      email: site.email,
      areaServed: COUNTRY,
      availableLanguage: ["uk"],
    },
    sameAs: socialProfiles(),
    hasMerchantReturnPolicy: organizationReturnPolicyJsonLd(),
    hasShippingService: shippingServiceJsonLd(delivery),
  };
}

/** No SearchAction: Google retired the sitelinks search box and /search is disallowed in robots.txt */
export function websiteJsonLd(): JsonLdObject {
  return {
    "@context": CONTEXT,
    "@type": "WebSite",
    "@id": WEBSITE_ID,
    name: site.name,
    alternateName: site.domainLabel,
    url: `${site.url}/`,
    inLanguage: "uk-UA",
    publisher: { "@id": ORGANIZATION_ID },
  };
}

/** The subset of the return policy Google reads inside an Offer */
export function offerReturnPolicyJsonLd(): JsonLdObject {
  return {
    "@type": "MerchantReturnPolicy",
    applicableCountry: COUNTRY,
    returnPolicyCategory: RETURN_WINDOW,
    merchantReturnDays: site.returnDays,
    returnMethod: RETURN_BY_MAIL,
    returnFees: CUSTOMER_PAYS_RETURN,
  };
}

/**
 * Offer.shippingDetails. With a fixed rate every orderable offer gets full inline details (a back
 * order is handled within the supplier lead time). Without one, in-stock offers point at the shop-wide
 * ShippingService; back orders get nothing because its handling time would understate their wait.
 */
export function offerShippingDetailsJsonLd(
  stock: StockStatus,
  deliveryDays: readonly [number, number],
  delivery: DeliveryTerms = site.delivery,
): JsonLdObject | undefined {
  if (stock === "out_of_stock") return undefined;
  const inStock = stock === "in_stock" || stock === "low_stock";

  if (typeof delivery.flatRateUah !== "number") {
    return inStock ? { "@type": "OfferShippingDetails", hasShippingService: { "@id": SHIPPING_SERVICE_ID } } : undefined;
  }

  return {
    "@type": "OfferShippingDetails",
    shippingRate: shippingRate(delivery.flatRateUah),
    shippingDestination,
    deliveryTime: {
      "@type": "ShippingDeliveryTime",
      handlingTime: dayRange(inStock ? delivery.handlingDays : deliveryDays),
      transitTime: dayRange(delivery.transitDays),
    },
  };
}

export interface ProductJsonLdInput {
  product: Pick<
    Product,
    | "id"
    | "slug"
    | "name"
    | "shortDescription"
    | "description"
    | "images"
    | "price"
    | "oldPrice"
    | "stock"
    | "deliveryDays"
    | "groupId"
    | "categoryId"
    | "rating"
    | "reviewsCount"
  >;
  brandName?: string | null;
  /** Top-level category name */
  groupName?: string | null;
  /** Leaf category name */
  categoryName?: string | null;
  /** Approved reviews shown on the page */
  reviews?: readonly Review[];
}

function isRating(value: number): boolean {
  return Number.isFinite(value) && value >= 1 && value <= 5;
}

/** Ratings and reviews only from real approved reviews — never invented */
function reviewFields(product: ProductJsonLdInput["product"], reviews: readonly Review[]): JsonLdObject {
  const out: JsonLdObject = {};
  if (product.reviewsCount > 0 && isRating(product.rating)) {
    out.aggregateRating = {
      "@type": "AggregateRating",
      ratingValue: product.rating,
      bestRating: 5,
      worstRating: 1,
      ratingCount: product.reviewsCount,
    };
  }
  const shown = reviews.filter((review) => isRating(review.rating) && cleanText(review.author)).slice(0, MAX_REVIEWS);
  if (shown.length) {
    out.review = shown.map((review) => ({
      "@type": "Review",
      author: { "@type": "Person", name: cleanText(review.author) },
      datePublished: review.date.slice(0, 10),
      reviewBody: cleanText(review.text),
      reviewRating: { "@type": "Rating", ratingValue: review.rating, bestRating: 5, worstRating: 1 },
    }));
  }
  return out;
}

/**
 * Product structured data for merchant listings, or null when the product cannot be listed: no real
 * photo (the category illustration is not a picture of the product) or no price.
 */
export function productJsonLd(input: ProductJsonLdInput, delivery: DeliveryTerms = site.delivery): JsonLdObject | null {
  const { product } = input;
  const image = merchantImages(product.images);
  if (!image.length || !(product.price > 0)) return null;

  const url = productUrl(product.slug);
  const brand = merchantBrand(input.brandName);
  const typePath = productTypePath(input.groupName, input.categoryName);
  const prices = merchantPrices(product);
  const shippingDetails = offerShippingDetailsJsonLd(product.stock, product.deliveryDays, delivery);

  return {
    "@context": CONTEXT,
    "@type": "Product",
    "@id": `${url}#product`,
    name: cleanText(product.name),
    description: merchantDescription(product),
    // The shop's own product id, the same value as g:id in the Merchant feed. The supplier article
    // number shown on the page is shared by many products and cannot identify one.
    sku: product.id,
    image,
    ...(brand ? { brand: { "@type": "Brand", name: brand } } : {}),
    category: [
      {
        "@type": "CategoryCode",
        inCodeSet: GPC_TAXONOMY_URL,
        codeValue: String(googleProductCategory(product.groupId, product.categoryId)),
      },
      ...(typePath ? [typePath] : []),
    ],
    offers: {
      "@type": "Offer",
      url,
      priceCurrency: CURRENCY,
      price: product.price,
      availability: schemaAvailability(product.stock),
      itemCondition: "https://schema.org/NewCondition",
      seller: { "@id": ORGANIZATION_ID },
      hasMerchantReturnPolicy: offerReturnPolicyJsonLd(),
      ...(shippingDetails ? { shippingDetails } : {}),
      ...(prices.sale !== null
        ? {
            priceSpecification: {
              "@type": "UnitPriceSpecification",
              priceType: "https://schema.org/StrikethroughPrice",
              price: prices.regular,
              priceCurrency: CURRENCY,
            },
          }
        : {}),
    },
    ...reviewFields(product, input.reviews ?? []),
  };
}

const STOCK_PHRASE: Record<StockStatus, string> = {
  in_stock: "в наявності",
  low_stock: "в наявності",
  preorder: "під замовлення",
  out_of_stock: "немає в наявності",
};

function asSentence(text: string): string {
  return /[.!?…]$/.test(text) ? text : `${text}.`;
}

/**
 * Meta description (≤ 160 characters) from real product data: name, price, availability, the short
 * description when it fits and the delivery/return promise. The name is shortened first so the price
 * and availability always survive.
 */
export function productMetaDescription(
  product: Pick<Product, "name" | "price" | "stock" | "shortDescription">,
): string {
  const name = truncateText(cleanText(product.name), 80);
  const offer = product.price > 0 ? `${formatPrice(product.price)}, ${STOCK_PHRASE[product.stock]}` : STOCK_PHRASE[product.stock];
  const head = `${name} — ${offer}.`;
  const tail = `Доставка по Україні, повернення ${countUk(site.returnDays, DAY_FORMS)}.`;

  const short = cleanText(product.shortDescription);
  const room = MAX_META_DESCRIPTION - head.length - tail.length - 2;
  const middle = short && room >= 20 ? asSentence(truncateText(short, room - 1)) : "";
  const text = [head, middle, tail].filter(Boolean).join(" ");
  return truncateText(text, MAX_META_DESCRIPTION);
}
