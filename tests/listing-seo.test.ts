import { describe, expect, it } from "vitest";
import {
  hasFilterParams,
  hasListingParams,
  listingPage,
  parseListingParams,
  type RawSearchParams,
} from "@/components/listing/params";
import { listingMetadata, listingSeo, type ListingMetadataInput } from "@/lib/seo/listing-metadata";
import { site } from "@/lib/site";

const PATH = "/catalog/kylymky";

function input(searchParams: RawSearchParams, over: Partial<ListingMetadataInput> = {}): ListingMetadataInput {
  return {
    title: "Килимки",
    description: "Килимки в салон і багажник.",
    pathname: PATH,
    searchParams,
    empty: false,
    ...over,
  };
}

describe("listingPage", () => {
  it.each([
    [undefined, 1],
    ["", 1],
    ["1", 1],
    ["2", 2],
    ["17", 17],
    ["abc", 1],
    ["0", 1],
    ["-3", 1],
    // parseInt semantics: the canonical names the page that is actually rendered
    ["2.5", 2],
    ["1e3", 1],
  ])("?page=%s → %i", (page, expected) => {
    expect(listingPage(page === undefined ? {} : { page })).toBe(expected);
  });

  it("takes the first value of a repeated param", () => {
    expect(listingPage({ page: ["3", "5"] })).toBe(3);
  });

  it("matches parseListingParams", () => {
    for (const page of ["abc", "0", "-3", "2.5", "1e3", "4"]) {
      expect(listingPage({ page })).toBe(parseListingParams({ page }).page);
    }
  });
});

describe("hasFilterParams", () => {
  it("ignores page and unknown params", () => {
    expect(hasFilterParams({})).toBe(false);
    expect(hasFilterParams({ page: "3" })).toBe(false);
    expect(hasFilterParams({ utm_source: "google", gclid: "x" })).toBe(false);
  });

  it.each(["brand", "min", "max", "instock", "sale", "category", "sort", "q"])("treats %s as a filter", (key) => {
    expect(hasFilterParams({ [key]: "1" })).toBe(true);
  });

  it("ignores empty strings and empty arrays", () => {
    expect(hasFilterParams({ brand: "", sort: [], min: undefined })).toBe(false);
    expect(hasFilterParams({ brand: ["weathertech"] })).toBe(true);
  });

  it("leaves hasListingParams counting page (the /catalog root relies on it)", () => {
    expect(hasListingParams({ page: "2" })).toBe(true);
    expect(hasListingParams({ q: "x" })).toBe(false);
    expect(hasListingParams({ page: "" })).toBe(false);
  });
});

describe("listingSeo", () => {
  it("page 1 is indexable with the bare pathname as canonical", () => {
    const seo = listingSeo(input({}));
    expect(seo).toMatchObject({ page: 1, indexable: true, canonical: PATH, title: "Килимки" });
    expect(seo.description).toBe("Килимки в салон і багажник.");
  });

  it("?page=1 and garbage page values canonicalise to the bare pathname", () => {
    for (const page of ["1", "abc", "0", "-3", "1e3", ""]) {
      expect(listingSeo(input({ page })).canonical).toBe(PATH);
    }
  });

  it("page N is self-canonical, indexable and has its own title and description", () => {
    const seo = listingSeo(input({ page: "3" }));
    expect(seo.indexable).toBe(true);
    expect(seo.canonical).toBe(`${PATH}?page=3`);
    expect(seo.title).toBe("Килимки — сторінка 3");
    expect(seo.description).toBe("Килимки в салон і багажник. Сторінка 3.");
  });

  it("a fractional page canonicalises to the integer page that is rendered", () => {
    expect(listingSeo(input({ page: "2.5" })).canonical).toBe(`${PATH}?page=2`);
  });

  it("filtered or sorted variants are noindex with the bare pathname as canonical, on any page", () => {
    for (const sp of [{ brand: "weathertech" }, { sort: "price_asc" }, { sale: "1", page: "4" }, { q: "чохол" }]) {
      const seo = listingSeo(input(sp));
      expect(seo.indexable).toBe(false);
      expect(seo.canonical).toBe(PATH);
    }
  });

  it("an empty listing is noindex", () => {
    const seo = listingSeo(input({}, { empty: true }));
    expect(seo.indexable).toBe(false);
    expect(seo.canonical).toBe(PATH);
  });

  it("keeps the description within 160 characters including the page suffix", () => {
    const long = "Дефлектори вікон і капота для вашого авто ".repeat(10);
    const page1 = listingSeo(input({}, { description: long }));
    const page12 = listingSeo(input({ page: "12" }, { description: long }));
    expect(page1.description.length).toBeLessThanOrEqual(160);
    expect(page12.description.length).toBeLessThanOrEqual(160);
    expect(page12.description.endsWith(" Сторінка 12.")).toBe(true);
  });
});

describe("listingMetadata", () => {
  it("indexable pages set no robots and a page-specific Open Graph block", () => {
    const meta = listingMetadata(input({ page: "2" }));
    expect(meta.robots).toBeUndefined();
    expect(meta.alternates).toEqual({ canonical: `${PATH}?page=2` });
    expect(meta.openGraph).toMatchObject({
      type: "website",
      siteName: site.name,
      locale: "uk_UA",
      title: "Килимки — сторінка 2",
      url: `${PATH}?page=2`,
    });
    expect(meta.openGraph).not.toHaveProperty("images");
  });

  it("filtered and empty pages are noindex, follow", () => {
    expect(listingMetadata(input({ min: "100" })).robots).toEqual({ index: false, follow: true });
    expect(listingMetadata(input({}, { empty: true })).robots).toEqual({ index: false, follow: true });
  });

  it("passes the inherited og:image through", () => {
    const images = [{ url: "https://tuningworld.com.ua/opengraph-image.png" }];
    expect(listingMetadata(input({}, { images })).openGraph).toMatchObject({ images });
  });
});
