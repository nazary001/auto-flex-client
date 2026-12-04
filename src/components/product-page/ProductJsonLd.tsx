import { JsonLd } from "@/components/seo/JsonLd";
import { productJsonLd, type ProductJsonLdInput } from "@/lib/seo/structured-data";

/** Product JSON-LD for merchant listings; renders nothing for products Google cannot list (no photo or price) */
export function ProductJsonLd(props: ProductJsonLdInput) {
  const data = productJsonLd(props);
  return data ? <JsonLd data={data} /> : null;
}
