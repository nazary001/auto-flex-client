import { describe, expect, it } from "vitest";
import { formatPrice } from "@/lib/format";
import { GPC_TAXONOMY_URL } from "@/lib/seo/google-category";
import {
  ORGANIZATION_ID,
  RETURN_POLICY_ID,
  SHIPPING_SERVICE_ID,
  offerShippingDetailsJsonLd,
  organizationJsonLd,
  productJsonLd,
  productMetaDescription,
  serializeJsonLd,
  websiteJsonLd,
  type DeliveryTerms,
  type ProductJsonLdInput,
} from "@/lib/seo/structured-data";
import { addressLine, site, type SiteContacts } from "@/lib/site";

const NO_FLAT_RATE: DeliveryTerms = { handlingDays: [1, 3], transitDays: [1, 3], flatRateUah: null };
const FLAT_RATE: DeliveryTerms = { handlingDays: [1, 2], transitDays: [1, 4], flatRateUah: 90 };
const NO_CONTACTS: SiteContacts = {
  phone: null,
  email: null,
  socials: { telegram: null, viber: null, instagram: null, facebook: null },
};
const ALL_CONTACTS: SiteContacts = {
  phone: { label: "+38 (044) 123-45-67", href: "tel:+380441234567" },
  email: "shop@example.com",
  socials: {
    telegram: "https://t.me/example",
    viber: "viber://chat?number=%2B380441234567",
    instagram: "https://www.instagram.com/example",
    facebook: null,
  },
};

function input(overrides: Partial<ProductJsonLdInput["product"]> = {}, extra: Partial<ProductJsonLdInput> = {}): ProductJsonLdInput {
  return {
    product: {
      id: "dd-1015",
      slug: "dzerkalni-nakladky-smart",
      name: "Накладки на дзеркала Smart Fortwo",
      shortDescription: "Для Smart.",
      description: ["Хромовані накладки на дзеркала.", "Кріплення на 3M скотч."],
      images: ["https://cdn.example.com/фото 1.jpg"],
      price: 1200,
      stock: "in_stock",
      deliveryDays: [5, 10],
      groupId: "khrom-nakladky",
      categoryId: "nakladky-na-dzerkala",
      rating: 0,
      reviewsCount: 0,
      ...overrides,
    },
    brandName: "Carmos",
    groupName: "Хром-накладки",
    categoryName: "Накладки на дзеркала",
    ...extra,
  };
}

function offersOf(data: Record<string, unknown> | null): Record<string, unknown> {
  expect(data).not.toBeNull();
  return (data as { offers: Record<string, unknown> }).offers;
}

describe("productJsonLd", () => {
  it("returns null without a real photo", () => {
    expect(productJsonLd(input({ images: [] }))).toBeNull();
    expect(productJsonLd(input({ images: ["  "] }))).toBeNull();
  });

  it("returns null when the price is 0", () => {
    expect(productJsonLd(input({ price: 0 }))).toBeNull();
  });

  it("uses the sale price as the offer price and the regular one as a strikethrough price", () => {
    const offers = offersOf(productJsonLd(input({ price: 900, oldPrice: 1200 })));
    expect(offers.price).toBe(900);
    expect(offers.priceSpecification).toEqual({
      "@type": "UnitPriceSpecification",
      priceType: "https://schema.org/StrikethroughPrice",
      price: 1200,
      priceCurrency: "UAH",
    });
  });

  it("has no price specification outside a sale", () => {
    expect(offersOf(productJsonLd(input())).priceSpecification).toBeUndefined();
  });

  it("marks preorder as a back order", () => {
    expect(offersOf(productJsonLd(input({ stock: "preorder" }))).availability).toBe("https://schema.org/BackOrder");
  });

  it("describes the offer with the seller, condition and the offer-level return policy", () => {
    const offers = offersOf(productJsonLd(input()));
    expect(offers.seller).toEqual({ "@id": ORGANIZATION_ID });
    expect(offers.itemCondition).toBe("https://schema.org/NewCondition");
    expect(offers.hasMerchantReturnPolicy).toMatchObject({
      applicableCountry: "UA",
      merchantReturnDays: site.returnDays,
      returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
    });
    expect(offers).not.toHaveProperty("priceValidUntil");
  });

  it("marks a marked-down or second-hand product as used, like the Merchant feed", () => {
    expect(offersOf(productJsonLd(input({ name: "Уцінка! Задній ліхтар (правий) Mercedes-Benz E-class W212" }))).itemCondition).toBe(
      "https://schema.org/UsedCondition",
    );
    expect(offersOf(productJsonLd(input({ name: "Оригінальні килимки (б/у) Volvo XC70" }))).itemCondition).toBe("https://schema.org/UsedCondition");
    expect(offersOf(productJsonLd(input({ name: "Передня фара (Ліва, Оригінал, Б.У.) Nissan Juke" }))).itemCondition).toBe(
      "https://schema.org/UsedCondition",
    );
    expect(offersOf(productJsonLd(input({ name: "Бокові пороги (без кріплень) BMW X3" }))).itemCondition).toBe("https://schema.org/NewCondition");
  });

  it("uses the Merchant feed title as the name", () => {
    expect(productJsonLd(input({ name: "УЦІНКА!  Протитуманки (2 шт)   Volkswagen Polo" }))).toMatchObject({ name: "Уцінка Протитуманки (2 шт) Volkswagen Polo" });
    expect(productJsonLd(input({ name: "НОВИНКА!!! Накладки на фари Renault Logan" }))).toMatchObject({ name: "Накладки на фари Renault Logan" });
    expect(productJsonLd(input())).toMatchObject({ name: "Накладки на дзеркала Smart Fortwo" });
  });

  it("leaves the service paragraph out of the description", () => {
    const data = productJsonLd(
      input({
        description: [
          "Хромовані накладки на дзеркала.",
          "Перед замовленням звірте модель і рік випуску свого авто з таблицею сумісності. Якщо сумніваєтеся — вкажіть VIN у замовленні, і ми перевіримо підбір перед відправленням.",
        ],
      }),
    ) as { description: string };
    expect(data.description).toBe("Хромовані накладки на дзеркала.");
  });

  it("has a Google category code and never an empty category", () => {
    const data = productJsonLd(input()) as { category: unknown[] };
    expect(data.category[0]).toEqual({ "@type": "CategoryCode", inCodeSet: GPC_TAXONOMY_URL, codeValue: "2642" });
    expect(data.category[1]).toBe("Хром-накладки > Накладки на дзеркала");

    const bare = productJsonLd(input({}, { groupName: null, categoryName: "" })) as { category: unknown[] };
    expect(bare.category).toHaveLength(1);
    expect(bare.category).not.toContain("");
  });

  it("emits neither mpn nor gtin", () => {
    const data = productJsonLd(input()) as Record<string, unknown>;
    expect(data).not.toHaveProperty("mpn");
    expect(data).not.toHaveProperty("gtin");
    expect(data.sku).toBe("dd-1015");
  });

  it("omits placeholder brands", () => {
    expect(productJsonLd(input({}, { brandName: "Інші виробники" }))).not.toHaveProperty("brand");
    expect(productJsonLd(input())).toMatchObject({ brand: { "@type": "Brand", name: "Carmos" } });
  });

  it("uses the full description and encoded image URLs", () => {
    const data = productJsonLd(input()) as { description: string; image: string[] };
    expect(data.description).toBe("Хромовані накладки на дзеркала. Кріплення на 3M скотч.");
    expect(data.image[0]).toBe("https://cdn.example.com/%D1%84%D0%BE%D1%82%D0%BE%201.jpg");
  });

  it("emits ratings and reviews only from real reviews", () => {
    expect(productJsonLd(input())).not.toHaveProperty("aggregateRating");
    expect(productJsonLd(input())).not.toHaveProperty("review");

    const reviews = Array.from({ length: 7 }, (_, index) => ({
      id: `r${index}`,
      productId: "dd-1015",
      author: "Олег",
      rating: 5,
      date: "2026-11-02T10:00:00.000Z",
      text: "Добре сіли.",
    }));
    const data = productJsonLd(input({ rating: 4.8, reviewsCount: 7 }, { reviews })) as Record<string, unknown>;
    expect(data.aggregateRating).toMatchObject({ ratingValue: 4.8, ratingCount: 7, bestRating: 5, worstRating: 1 });
    expect(data.review).toHaveLength(5);
    expect((data.review as Record<string, unknown>[])[0]).toMatchObject({
      author: { "@type": "Person", name: "Олег" },
      datePublished: "2026-11-02",
    });
  });
});

describe("offerShippingDetailsJsonLd", () => {
  it("points offers at the shop-wide shipping service when there is no flat rate, except back orders", () => {
    const expected = { "@type": "OfferShippingDetails", hasShippingService: { "@id": SHIPPING_SERVICE_ID } };
    expect(offerShippingDetailsJsonLd("in_stock", [5, 10], NO_FLAT_RATE)).toEqual(expected);
    expect(offerShippingDetailsJsonLd("low_stock", [5, 10], NO_FLAT_RATE)).toEqual(expected);
    expect(offerShippingDetailsJsonLd("out_of_stock", [5, 10], NO_FLAT_RATE)).toEqual(expected);
    expect(offerShippingDetailsJsonLd("preorder", [5, 10], NO_FLAT_RATE)).toBeUndefined();
  });

  it("gives full inline details with a flat rate, using the supplier lead time for back orders", () => {
    const inStock = offerShippingDetailsJsonLd("in_stock", [5, 10], FLAT_RATE);
    expect(inStock).toMatchObject({
      "@type": "OfferShippingDetails",
      shippingRate: { "@type": "MonetaryAmount", value: 90, currency: "UAH" },
      shippingDestination: { "@type": "DefinedRegion", addressCountry: "UA" },
      deliveryTime: {
        "@type": "ShippingDeliveryTime",
        handlingTime: { minValue: 1, maxValue: 2, unitCode: "DAY" },
        transitTime: { minValue: 1, maxValue: 4, unitCode: "DAY" },
      },
    });
    expect(offerShippingDetailsJsonLd("preorder", [5, 10], FLAT_RATE)).toMatchObject({
      deliveryTime: { handlingTime: { minValue: 5, maxValue: 10 } },
    });
    expect(offerShippingDetailsJsonLd("out_of_stock", [5, 10], FLAT_RATE)).toMatchObject({
      deliveryTime: { handlingTime: { minValue: 1, maxValue: 2 } },
    });
  });

  it("is attached to the product offer", () => {
    expect(offersOf(productJsonLd(input(), FLAT_RATE)).shippingDetails).toMatchObject({ shippingRate: { value: 90 } });
    expect(offersOf(productJsonLd(input({ stock: "preorder" }), NO_FLAT_RATE))).not.toHaveProperty("shippingDetails");
  });
});

describe("organizationJsonLd / websiteJsonLd", () => {
  it("publishes the return policy and the shipping service with stable ids", () => {
    const org = organizationJsonLd(NO_FLAT_RATE) as Record<string, Record<string, unknown>>;
    expect(org["@type"]).toBe("OnlineStore");
    expect(org["@id"]).toBe(ORGANIZATION_ID);
    expect(org.hasMerchantReturnPolicy).toMatchObject({
      "@id": RETURN_POLICY_ID,
      merchantReturnDays: site.returnDays,
      itemDefectReturnFees: "https://schema.org/FreeReturn",
      merchantReturnLink: `${site.url}/povernennia`,
    });
    expect(org.hasShippingService).toMatchObject({
      "@id": SHIPPING_SERVICE_ID,
      handlingTime: { duration: { minValue: 1, maxValue: 3, unitCode: "DAY" } },
    });
    expect(org.hasShippingService.shippingConditions).not.toHaveProperty("shippingRate");
    expect(organizationJsonLd(FLAT_RATE)).toMatchObject({
      hasShippingService: { shippingConditions: { shippingRate: { value: 90, currency: "UAH" } } },
    });
  });

  it("leaves out telephone, email, contactPoint and sameAs while no contacts are published", () => {
    const org = organizationJsonLd(NO_FLAT_RATE, NO_CONTACTS);
    expect(org).not.toHaveProperty("telephone");
    expect(org).not.toHaveProperty("email");
    expect(org).not.toHaveProperty("contactPoint");
    expect(org).not.toHaveProperty("sameAs");
  });

  it("publishes the contacts that are set, with only web social profiles in sameAs", () => {
    const org = organizationJsonLd(NO_FLAT_RATE, ALL_CONTACTS);
    expect(org).toMatchObject({
      telephone: "+380441234567",
      email: "shop@example.com",
      contactPoint: {
        "@type": "ContactPoint",
        contactType: "customer service",
        telephone: "+380441234567",
        email: "shop@example.com",
        areaServed: "UA",
      },
    });
    expect(org.sameAs).toEqual(["https://t.me/example", "https://www.instagram.com/example"]);
  });

  it("emits a contactPoint with only the channel that is set", () => {
    const org = organizationJsonLd(NO_FLAT_RATE, { ...NO_CONTACTS, email: "shop@example.com" });
    expect(org.contactPoint).toMatchObject({ email: "shop@example.com" });
    expect(org.contactPoint).not.toHaveProperty("telephone");
    expect(org).not.toHaveProperty("sameAs");
  });

  it("publishes the postal address when it is set and leaves it out otherwise", () => {
    const address = { postalCode: "01001", country: "Україна", city: "Київ", street: "вулиця Хрещатик, 1" };
    expect(organizationJsonLd(NO_FLAT_RATE, NO_CONTACTS, address).address).toEqual({
      "@type": "PostalAddress",
      streetAddress: "вулиця Хрещатик, 1",
      addressLocality: "Київ",
      postalCode: "01001",
      addressCountry: "UA",
    });
    expect(organizationJsonLd(NO_FLAT_RATE, NO_CONTACTS, null)).not.toHaveProperty("address");
    expect(addressLine(address)).toBe("01001, Україна, Київ, вулиця Хрещатик, 1");
    expect(addressLine(null)).toBeNull();
  });

  it("lists only web social profiles and no placeholder legal details", () => {
    const org = organizationJsonLd() as Record<string, unknown>;
    for (const url of (org.sameAs as string[] | undefined) ?? []) expect(url).toMatch(/^https?:\/\//);
    expect(org).not.toHaveProperty("taxID");
    expect(org).not.toHaveProperty("legalName");
  });

  it("describes the website without a SearchAction", () => {
    const website = websiteJsonLd();
    expect(website).toMatchObject({ "@type": "WebSite", publisher: { "@id": ORGANIZATION_ID } });
    expect(website).not.toHaveProperty("potentialAction");
    expect(JSON.stringify(website)).not.toContain("SearchAction");
  });
});

describe("productMetaDescription", () => {
  it("names the product, the price and the availability within 160 characters", () => {
    const text = productMetaDescription({ name: "Накладки на дзеркала Smart Fortwo", price: 1200, stock: "in_stock", shortDescription: "Для Smart." });
    expect(text.length).toBeLessThanOrEqual(160);
    expect(text).toContain("Накладки на дзеркала Smart Fortwo");
    expect(text).toContain(formatPrice(1200));
    expect(text).toContain("в наявності");
    expect(text).not.toBe("Для Smart.");
  });

  it("keeps the price when the name and short description are long", () => {
    const name = "Дефлектори вікон (вітровики) HIC для Toyota Land Cruiser Prado 150 2009-2023 з хромованим молдингом, комплект 4 шт";
    const text = productMetaDescription({ name, price: 3450, stock: "preorder", shortDescription: "Опис ".repeat(60) });
    expect(text.length).toBeLessThanOrEqual(160);
    expect(text.startsWith(name.slice(0, 40))).toBe(true);
    expect(text).toContain(formatPrice(3450));
    expect(text).toContain("під замовлення");
  });
});

describe("serializeJsonLd", () => {
  it("cannot be broken out of by </script>", () => {
    const html = serializeJsonLd({ name: "</script><script>alert(1)</script>" });
    expect(html).not.toContain("<");
    expect(html).toContain("\\u003c/script>");
    expect(JSON.parse(html)).toEqual({ name: "</script><script>alert(1)</script>" });
  });
});
