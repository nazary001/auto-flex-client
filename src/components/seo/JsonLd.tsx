import { serializeJsonLd } from "@/lib/seo/structured-data";

/** schema.org structured data as a <script type="application/ld+json"> (server component) */
export function JsonLd({ data }: { data: object | object[] }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }} />;
}
