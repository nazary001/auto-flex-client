import { gunzipSync } from "node:zlib";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GPC_VEHICLE_PARTS, googleProductCategory } from "@/lib/seo/google-category";
import {
  backorderDate,
  merchantCondition,
  merchantDescription,
  merchantPrices,
  merchantTitle,
  normalizeImageUrl,
  productUrl,
  schemaCondition,
  truncateText,
} from "@/lib/seo/merchant";
import type { FeedProductDoc } from "@/lib/server/feed/google-merchant";
import { site } from "@/lib/site";

/*
 * Pure tests of the Merchant Center feed. The database and taxonomy modules are replaced by an
 * in-memory fake cursor, so the generator and the route can be exercised without MongoDB.
 */

const fake = vi.hoisted(() => ({
  docs: [] as unknown[],
  failAfter: Infinity,
  closed: 0,
  limit: undefined as number | undefined,
  findOptions: undefined as Record<string, unknown> | undefined,
}));

vi.mock("@/lib/server/db/client", () => ({
  getDb: async () => ({
    collection: () => ({
      find: (_filter: unknown, options?: Record<string, unknown>) => {
        fake.findOptions = options;
        let served = false;
        const cursor = {
          batchSize: () => cursor,
          limit: (n: number) => {
            fake.limit = n;
            return cursor;
          },
          hasNext: async () => {
            if (fake.failAfter === 0) throw new Error("cursor died");
            return !served;
          },
          readBufferedDocuments: () => {
            served = true;
            const docs = fake.docs.slice(0, fake.limit ?? fake.docs.length);
            if (fake.failAfter < docs.length) {
              // A generator over the batch that throws mid-way, like a network error on getMore
              return (function* () {
                for (let i = 0; i < docs.length; i++) {
                  if (i === fake.failAfter) throw new Error("cursor died");
                  yield docs[i];
                }
              })();
            }
            return docs;
          },
          close: async () => {
            fake.closed++;
          },
        };
        return cursor;
      },
    }),
  }),
}));

vi.mock("@/lib/server/catalog/taxonomy-cache", () => ({
  getTaxonomy: async () => ({ categoryById: new Map([["kylymky", { id: "kylymky", name: "Килимки" }]]) }),
}));

const { escapeXml, formatFeedPrice, GOOGLE_FEED_FOOTER, googleFeedChunks, googleFeedItemXml } = await import("@/lib/server/feed/google-merchant");

const NOW = new Date("2026-12-04T10:00:00Z");

function doc(overrides: Partial<FeedProductDoc> = {}): FeedProductDoc {
  return {
    _id: "dd-1015",
    slug: "kylymky-eva-bmw-x5",
    name: "Килимки EVA BMW X5",
    brandName: "DD Tuning",
    categoryId: "kylymky-eva",
    categoryName: "Килимки EVA",
    groupId: "kylymky",
    price: 1641,
    stock: "in_stock",
    deliveryDays: [1, 3],
    description: ["Опис килимків."],
    shortDescription: "",
    images: ["https://media.ddaudio.com.ua/a.jpg"],
    ...overrides,
  };
}

function item(overrides: Partial<FeedProductDoc> = {}, groupName?: string): string {
  const xml = googleFeedItemXml(doc(overrides), { groupName, now: NOW });
  if (xml === null) throw new Error("item skipped");
  return xml;
}

function tag(xml: string, name: string): string[] {
  return [...xml.matchAll(new RegExp(`<g:${name}>([^<]*)</g:${name}>`, "g"))].map((m) => m[1]);
}

afterEach(() => {
  fake.docs = [];
  fake.failAfter = Infinity;
  fake.closed = 0;
  fake.limit = undefined;
});

describe("escapeXml", () => {
  it("escapes the five XML special characters", () => {
    expect(escapeXml(`a & b < c > d "e" 'f'`)).toBe("a &amp; b &lt; c &gt; d &quot;e&quot; &apos;f&apos;");
  });

  it("replaces lone surrogates so the output is valid UTF-8", () => {
    expect(escapeXml("a\uD800b")).toBe("a�b");
    expect(escapeXml("😀")).toBe("😀");
  });
});

describe("googleFeedItemXml", () => {
  it("writes the required fields with the product id, link and category", () => {
    const xml = item({}, "Килимки");
    expect(tag(xml, "id")).toEqual(["dd-1015"]);
    expect(tag(xml, "title")).toEqual(["Килимки EVA BMW X5"]);
    expect(tag(xml, "description")).toEqual(["Опис килимків."]);
    expect(tag(xml, "link")).toEqual([productUrl("kylymky-eva-bmw-x5")]);
    expect(tag(xml, "availability")).toEqual(["in_stock"]);
    expect(tag(xml, "availability_date")).toEqual([]);
    expect(tag(xml, "price")).toEqual(["1641.00 UAH"]);
    expect(tag(xml, "sale_price")).toEqual([]);
    expect(tag(xml, "brand")).toEqual(["DD Tuning"]);
    expect(tag(xml, "identifier_exists")).toEqual(["no"]);
    expect(tag(xml, "condition")).toEqual(["new"]);
    expect(tag(xml, "google_product_category")).toEqual(["8232"]);
    expect(tag(xml, "product_type")).toEqual(["Килимки &gt; Килимки EVA"]);
    expect(xml).not.toContain("g:mpn");
    expect(xml).not.toContain("g:shipping");
  });

  it("escapes markup and strips control characters from texts", () => {
    const xml = item({ name: "Rock & Roll <b>\"X\"</b>\u0001\u000B", description: ["a\u0000b & c"] });
    expect(tag(xml, "title")).toEqual(["Rock &amp; Roll &lt;b&gt;&quot;X&quot;&lt;/b&gt;"]);
    expect(tag(xml, "description")).toEqual(["ab &amp; c"]);
    expect(xml).not.toMatch(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/);
  });

  it("sends the regular price as price and the current one as sale_price during a sale", () => {
    const xml = item({ price: 1460, oldPrice: 1641 });
    expect(tag(xml, "price")).toEqual(["1641.00 UAH"]);
    expect(tag(xml, "sale_price")).toEqual(["1460.00 UAH"]);
  });

  it("marks a preorder as backorder with an availability date", () => {
    const xml = item({ stock: "preorder", deliveryDays: [3, 7] });
    expect(tag(xml, "availability")).toEqual(["backorder"]);
    expect(tag(xml, "availability_date")).toEqual(["2026-12-11T00:00Z"]);
  });

  it("maps low and absent stock", () => {
    expect(tag(item({ stock: "low_stock" }), "availability")).toEqual(["in_stock"]);
    expect(tag(item({ stock: "out_of_stock" }), "availability")).toEqual(["out_of_stock"]);
  });

  it("skips products Google would reject", () => {
    const ctx = { now: NOW };
    expect(googleFeedItemXml(doc({ images: [] }), ctx)).toBeNull();
    expect(googleFeedItemXml(doc({ images: ["   ", "javascript:alert(1)"] }), ctx)).toBeNull();
    expect(googleFeedItemXml(doc({ price: 0 }), ctx)).toBeNull();
    expect(googleFeedItemXml(doc({ name: " \u0001 " }), ctx)).toBeNull();
    expect(googleFeedItemXml(doc({ slug: "" }), ctx)).toBeNull();
  });

  it("sends at most one main and ten additional images, percent-encoded", () => {
    const images = Array.from({ length: 15 }, (_, i) => `https://media.ddaudio.com.ua/фото ${i}.jpg`);
    const xml = item({ images });
    expect(tag(xml, "image_link")).toEqual(["https://media.ddaudio.com.ua/%D1%84%D0%BE%D1%82%D0%BE%200.jpg"]);
    const additional = tag(xml, "additional_image_link");
    expect(additional).toHaveLength(10);
    expect(additional.every((url) => /^https:\/\/[\x21-\x7E]+$/.test(url))).toBe(true);
  });

  it("omits a placeholder brand and an unknown category path", () => {
    const xml = item({ brandName: "Інші виробники", categoryName: "" });
    expect(xml).not.toContain("g:brand");
    expect(xml).not.toContain("g:product_type");
    expect(tag(xml, "google_product_category")).toHaveLength(1);
  });

  it("cuts the title to 150 characters", () => {
    const title = tag(item({ name: "Дефлектор ".repeat(40) }), "title")[0];
    expect(title.length).toBeLessThanOrEqual(150);
    expect(title.endsWith("…")).toBe(true);
  });

  it("sends marked-down and second-hand products as used", () => {
    expect(tag(item({ name: "Уцінка Бокові пороги без болтів (2 шт) Volvo XC60" }), "condition")).toEqual(["used"]);
    expect(tag(item({ name: "Оригінальні килимки (б/у) Volvo XC70" }), "condition")).toEqual(["used"]);
    expect(tag(item({ name: "Капот (Оригінал, б/в) Cadillac Escalade" }), "condition")).toEqual(["used"]);
    expect(tag(item({ name: "Бокові пороги OEM (2 шт) (без кріплень) BMW X3 G01" }), "condition")).toEqual(["new"]);
  });

  it("sends the title and description without promotional shouting or the service paragraph", () => {
    const xml = item({
      name: "НОВИНКА!!! Накладки на фари (2 шт., нерж) Renault Logan MCV",
      description: [
        "НОВИНКА!!! Накладки на фари (2 шт., нерж) — аксесуар.",
        "Перед замовленням звірте модель і рік випуску свого авто з таблицею сумісності. Якщо є сумніви — надішліть нам VIN або фото, і ми перевіримо підбір перед відправленням.",
      ],
    });
    expect(tag(xml, "title")).toEqual(["Накладки на фари (2 шт., нерж) Renault Logan MCV"]);
    expect(tag(xml, "description")).toEqual(["Накладки на фари (2 шт., нерж) — аксесуар."]);
  });

  it("formats prices with two decimals", () => {
    expect(formatFeedPrice(12)).toBe("12.00 UAH");
  });
});

describe("googleFeedChunks", () => {
  async function collect(options?: Parameters<typeof googleFeedChunks>[0]): Promise<string> {
    let out = "";
    for await (const chunk of googleFeedChunks({ now: NOW, ...options })) out += chunk;
    return out;
  }

  it("wraps the items in an RSS channel and closes the cursor", async () => {
    fake.docs = [doc(), doc({ _id: "dd-2", price: 0 }), doc({ _id: "dd-3" })];
    const xml = await collect();
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">')).toBe(true);
    expect(tag(xml, "id")).toEqual(["dd-1015", "dd-3"]);
    expect(tag(xml, "product_type")[0]).toBe("Килимки &gt; Килимки EVA");
    expect(xml.endsWith(GOOGLE_FEED_FOOTER)).toBe(true);
    expect(fake.closed).toBe(1);
  });

  it("scans in _id order, so a product re-indexed by the nightly sync is not read twice", async () => {
    fake.docs = [doc()];
    await collect();
    expect(fake.findOptions).toMatchObject({ sort: { _id: 1 }, hint: { _id: 1 } });
  });

  it("never closes the document after a failure", async () => {
    fake.docs = [doc(), doc({ _id: "dd-2" })];
    fake.failAfter = 1;
    let out = "";
    await expect(async () => {
      for await (const chunk of googleFeedChunks({ now: NOW })) out += chunk;
    }).rejects.toThrow("cursor died");
    expect(out).not.toContain("</rss>");
    expect(fake.closed).toBe(1);
  });

  it("closes the cursor when the consumer stops early", async () => {
    fake.docs = Array.from({ length: 2000 }, (_, i) => doc({ _id: `dd-${i}`, description: ["x".repeat(100)] }));
    const chunks = googleFeedChunks({ now: NOW });
    await chunks.next(); // header
    const first = await chunks.next();
    expect(first.done).toBe(false);
    await chunks.return(undefined);
    expect(fake.closed).toBe(1);
  });
});

describe("GET /feeds/google.xml.gz", () => {
  it("streams a gzip-compressed feed with the expected headers and honours ?limit", async () => {
    fake.docs = [doc(), doc({ _id: "dd-2" }), doc({ _id: "dd-3" })];
    const { GET } = await import("@/app/feeds/google.xml.gz/route");
    const response = await GET(new Request("http://localhost/feeds/google.xml.gz?limit=2"));
    expect(response.headers.get("content-type")).toBe("application/gzip");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("x-robots-tag")).toBe("noindex");
    const xml = gunzipSync(Buffer.from(await response.arrayBuffer())).toString("utf8");
    expect(tag(xml, "id")).toEqual(["dd-1015", "dd-2"]);
    expect(xml.endsWith("</rss>\n")).toBe(true);
    expect(fake.closed).toBe(1);
  });

  it("aborts the body when the feed fails mid-stream", async () => {
    fake.docs = [doc(), doc({ _id: "dd-2" })];
    fake.failAfter = 0;
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { GET } = await import("@/app/feeds/google.xml.gz/route");
    const response = await GET(new Request("http://localhost/feeds/google.xml.gz"));
    expect(response.status).toBe(200);
    await expect(response.arrayBuffer()).rejects.toThrow();
    vi.restoreAllMocks();
  });
});

describe("merchant helpers", () => {
  it("productUrl keeps catalog slugs as they are and percent-encodes anything else", () => {
    expect(productUrl("kylymky-eva-bmw-x5-1015")).toBe(`${site.url}/product/kylymky-eva-bmw-x5-1015`);
    expect(productUrl("килимок eva?2")).toBe(`${site.url}/product/%D0%BA%D0%B8%D0%BB%D0%B8%D0%BC%D0%BE%D0%BA%20eva%3F2`);
  });

  it("normalizeImageUrl encodes spaces and Cyrillic, keeps encoded URLs and rejects junk", () => {
    expect(normalizeImageUrl(" https://media.ddaudio.com.ua/img/Килимок 1.jpg ")).toBe(
      "https://media.ddaudio.com.ua/img/%D0%9A%D0%B8%D0%BB%D0%B8%D0%BC%D0%BE%D0%BA%201.jpg",
    );
    expect(normalizeImageUrl("https://media.ddaudio.com.ua/a%20b.jpg")).toBe("https://media.ddaudio.com.ua/a%20b.jpg");
    expect(normalizeImageUrl("/images/a.jpg")).toBe(new URL("/images/a.jpg", productUrl("x")).href);
    expect(normalizeImageUrl("http://[bad")).toBeNull();
    expect(normalizeImageUrl("data:image/png;base64,AAAA")).toBeNull();
    expect(normalizeImageUrl("")).toBeNull();
    expect(normalizeImageUrl(undefined)).toBeNull();
  });

  it("truncateText never exceeds the limit and prefers a word boundary", () => {
    expect(truncateText("short", 10)).toBe("short");
    const cut = truncateText("alpha beta gamma delta", 15);
    expect(cut).toBe("alpha beta…");
    expect(cut.length).toBeLessThanOrEqual(15);
    expect(truncateText("x".repeat(30), 10)).toBe(`${"x".repeat(9)}…`);
  });

  it("merchantPrices treats oldPrice as the regular price only when it is higher", () => {
    expect(merchantPrices({ price: 1460, oldPrice: 1641 })).toEqual({ regular: 1641, sale: 1460 });
    expect(merchantPrices({ price: 1460, oldPrice: 1000 })).toEqual({ regular: 1460, sale: null });
    expect(merchantPrices({ price: 1460 })).toEqual({ regular: 1460, sale: null });
  });

  it("merchantCondition reads markdowns and second-hand items from the name", () => {
    const used = [
      "Уцінка Бокові пороги OEM (2 шт) (без кріплень) BMW X3 G01",
      "УЦІНКА! Накладки на дзеркала AMG-Look (2 шт) Mercedes-Benz Mercedes C-class W205",
      "Уцінка! Задній ліхтар LED (2017-2023, пасажирська сторона, 2 шт) Toyota Land Cruiser Prado 150",
      "УЦІНКА Емблема (2013-2016, Туреччина) Renault Megane III",
      "Уцінка-2 Передня Lip накладка DPT V-1 (2013-2017, Під фарбування) Skoda Octavia III A7",
      "Накладки на ручки (Уцінка не комплект OmsaLine) Mitsubishi Outlander",
      "Оригінальні килимки (б/у) Volvo XC70",
      "Оригінальні перемички багажник (б/у, 2021 рік) Lexus RX",
      "Передня решітка 2019-2023 (Оригінал, Б/У, стан ідеальний) Mercedes-Benz Mercedes GLS X167",
      "Вживаний задній ліхтар Toyota Camry",
      "Килимки (уживані) Volvo XC70",
      "Передня фара (Ліва, Оригінал, Б.У.) Nissan Juke",
      "Задні LED ліхтарі (Оригінал, б.у. 2019 рік) Nissan Armada",
      "Бризковик Б.У. передній лівий (оригінал) Nissan Maxima",
      "Капот (Оригінал, б/в) Cadillac Escalade",
    ];
    for (const name of used) expect(merchantCondition(name), name).toBe("used");
    const fresh = [
      "Бокові пороги OEM (2 шт) (без кріплень) BMW X3 G01",
      "Бушвакери (розширювачі арок) Toyota Hilux",
      "Ковпаки R15 (бу-стиль) Renault",
      "Омивач скла, готовий до вживання, 4 л",
      "Невживаний комплект килимків Volvo XC70",
      "Кронштейн б/вкладиш Toyota",
      "Килимки EVA BMW X5",
      "",
    ];
    for (const name of fresh) expect(merchantCondition(name), name).toBe("new");
    expect(schemaCondition("used")).toBe("https://schema.org/UsedCondition");
    expect(schemaCondition("new")).toBe("https://schema.org/NewCondition");
  });

  it("merchantTitle drops shouted promotional openers and keeps the markdown as plain «Уцінка»", () => {
    expect(merchantTitle("НОВИНКА!!! Бокові пороги Maya V2 (2 шт., алюміній) Volkswagen Tiguan")).toBe("Бокові пороги Maya V2 (2 шт., алюміній) Volkswagen Tiguan");
    expect(merchantTitle("РОЗПРОДАЖ!!! Рейлінги Сірі матові (пласт. крепл) Довга база Fiat Scudo")).toBe("Рейлінги Сірі матові (пласт. крепл) Довга база Fiat Scudo");
    expect(merchantTitle("УЦІНКА! Протитуманки (2 шт, галоген) Volkswagen Polo")).toBe("Уцінка Протитуманки (2 шт, галоген) Volkswagen Polo");
    expect(merchantTitle("Уцінка! Передня ліп юбка TRD (2021-2022) Lexus LX570/450d")).toBe("Уцінка Передня ліп юбка TRD (2021-2022) Lexus LX570/450d");
    expect(merchantTitle("УЦІНКА Емблема (2013-2016, Туреччина) Renault Megane III")).toBe("Уцінка Емблема (2013-2016, Туреччина) Renault Megane III");
    // Already plain, or the word later in the name: unchanged
    for (const name of [
      "Уцінка Вітровики (4 шт, HIC) Skoda Kodiaq",
      "Уцінка-2 Передня Lip накладка DPT V-1 (2013-2017, Під фарбування) Skoda Octavia III A7",
      "Накладки на ручки (Уцінка не комплект OmsaLine) Mitsubishi Outlander",
      "Щітки склоочисників Invels Hybryd (8 типів кріплень, на всі авто!)",
      "Накладки НОВИНКА 2024 Renault",
      "Новинка сезону 2024 Renault",
      "Розпродажна ціна не входить у назву Renault",
    ]) {
      expect(merchantTitle(name)).toBe(name);
    }
    // Shouted by "!" or by capitals, whatever the spacing
    expect(merchantTitle("Новинка! Бокові пороги Volkswagen Tiguan")).toBe("Бокові пороги Volkswagen Tiguan");
    expect(merchantTitle("НОВИНКА Бокові пороги Volkswagen Tiguan")).toBe("Бокові пороги Volkswagen Tiguan");
    // A name that is nothing but the promo word never becomes empty
    expect(merchantTitle("НОВИНКА!!!")).toBe("Новинка");
    expect(merchantTitle(" УЦІНКА! ")).toBe("Уцінка");
  });

  it("merchantDescription leaves out the service paragraph, old and new wording", () => {
    const old =
      "Перед замовленням звірте модель і рік випуску свого авто з таблицею сумісності. Якщо є сумніви — надішліть нам VIN або фото, і ми перевіримо підбір перед відправленням.";
    const fresh =
      "Перед замовленням звірте модель і рік випуску свого авто з таблицею сумісності. Якщо сумніваєтеся — вкажіть VIN у замовленні, і ми перевіримо підбір перед відправленням.";
    const product = { name: "Килимки EVA BMW X5", shortDescription: "Для BMW X5." };
    expect(merchantDescription({ ...product, description: ["Килимки EVA — аксесуар.", "Характеристики: колір — чорний.", old] })).toBe(
      "Килимки EVA — аксесуар. Характеристики: колір — чорний.",
    );
    expect(merchantDescription({ ...product, description: ["Килимки EVA — аксесуар.", fresh] })).toBe("Килимки EVA — аксесуар.");
    expect(merchantDescription({ ...product, description: [old] })).toBe("Для BMW X5.");
    expect(merchantDescription({ name: product.name, description: [fresh] })).toBe("Килимки EVA BMW X5");
    expect(merchantDescription({ ...product, description: ["УЦІНКА! Протитуманки — аксесуар.", fresh] })).toBe("Уцінка Протитуманки — аксесуар.");
  });

  it("backorderDate adds the longest lead time, clamped to 1..180 days", () => {
    expect(backorderDate([3, 7], NOW)).toBe("2026-12-11");
    expect(backorderDate(undefined, NOW)).toBe("2026-12-18");
    expect(backorderDate([0, 0], NOW)).toBe("2026-12-05");
    expect(backorderDate([1, 999], NOW)).toBe("2027-06-02");
  });
});

describe("googleProductCategory", () => {
  it("prefers the leaf override, then the group, then the default", () => {
    expect(googleProductCategory("avtokhimiia", "avtoshampuni")).toBe(2590);
    expect(googleProductCategory("avtokhimiia", "unknown-leaf")).toBe(913);
    expect(googleProductCategory("unknown-group", "unknown-leaf")).toBe(GPC_VEHICLE_PARTS);
    expect(googleProductCategory(undefined, undefined)).toBe(5613);
  });
});
