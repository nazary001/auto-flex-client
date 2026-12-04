import type { Metadata } from "next";
import { hasFilterParams, listingPage, type RawSearchParams } from "@/components/listing/params";
import { truncateText } from "@/lib/seo/merchant";
import { site } from "@/lib/site";

/*
 * Robots, canonical and titles for the product listings (category, brand, make, model), following
 * Google's pagination guidance:
 *   - every page of a plain sequence is self-canonical and indexable (?page=N, never page 1 as the
 *     canonical), with its own title and description, so crawlers reach the products past page 1;
 *   - filtered / sorted variants are noindex,follow with the bare listing as canonical;
 *   - an empty listing is noindex (a soft 404 otherwise) and is left out of the sitemap.
 */

const MAX_DESCRIPTION_LENGTH = 160;

type OpenGraphImages = NonNullable<Metadata["openGraph"]>["images"];

export interface ListingMetadataInput {
  /** Page-1 title, without the site name (the root layout's template appends it) */
  title: string;
  description: string;
  /** Listing path without query, e.g. "/catalog/kylymky" */
  pathname: string;
  searchParams: RawSearchParams;
  /** The listing has no visible products */
  empty: boolean;
  /**
   * og:image resolved by the parent segments (the root opengraph-image file). A page-level openGraph
   * object replaces the parent's whole object, images included, so they have to be passed on.
   */
  images?: OpenGraphImages;
}

export interface ListingSeo {
  page: number;
  indexable: boolean;
  canonical: string;
  title: string;
  description: string;
}

/** Pure decision behind listingMetadata — exported for tests */
export function listingSeo({ title, description, pathname, searchParams, empty }: ListingMetadataInput): ListingSeo {
  const page = listingPage(searchParams);
  const filtered = hasFilterParams(searchParams);
  const pageSuffix = page > 1 ? ` Сторінка ${page}.` : "";
  return {
    page,
    indexable: !filtered && !empty,
    // A filtered variant points at the bare listing whatever its page; ?page=1 is the bare listing too.
    canonical: !filtered && page > 1 ? `${pathname}?page=${page}` : pathname,
    title: page > 1 ? `${title} — сторінка ${page}` : title,
    description: `${truncateText(description, MAX_DESCRIPTION_LENGTH - pageSuffix.length)}${pageSuffix}`,
  };
}

export function listingMetadata(input: ListingMetadataInput): Metadata {
  const { indexable, canonical, title, description } = listingSeo(input);
  return {
    title,
    description,
    alternates: { canonical },
    ...(indexable ? {} : { robots: { index: false, follow: true } }),
    openGraph: {
      type: "website",
      siteName: site.name,
      locale: "uk_UA",
      title,
      description,
      url: canonical,
      ...(input.images ? { images: input.images } : {}),
    },
  };
}
