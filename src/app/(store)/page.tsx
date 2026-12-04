import type { Metadata, ResolvingMetadata } from "next";
import { BenefitsBar } from "@/components/catalog/BenefitsBar";
import { CategorySidebar } from "@/components/catalog/CategorySidebar";
import { getSelectorData } from "@/components/catalog/VehicleBar";
import { BlogTeasers } from "@/components/home/BlogTeasers";
import { BrandTiles } from "@/components/home/BrandTiles";
import { CategoryTiles } from "@/components/home/CategoryTiles";
import { Hero } from "@/components/home/Hero";
import { HomeFaq } from "@/components/home/HomeFaq";
import { HowItWorks } from "@/components/home/HowItWorks";
import { MakesCard } from "@/components/home/MakesCard";
import { MakeTiles } from "@/components/home/MakeTiles";
import { Promotions } from "@/components/home/Promotions";
import { ProductTabs } from "@/components/home/ProductTabs";
import { SeoText } from "@/components/home/SeoText";
import { JsonLd } from "@/components/seo/JsonLd";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { articles } from "@/data/articles";
import { toCardList } from "@/lib/card";
import {
  countProducts,
  getBrands,
  getCategoryProductCount,
  getMakes,
  getModels,
  getNewProducts,
  getPopularProducts,
  getSaleProducts,
  getTopCategories,
} from "@/lib/catalog";
import { getFaq, getPromos } from "@/lib/content";
import { organizationJsonLd, websiteJsonLd } from "@/lib/seo/structured-data";
import { site } from "@/lib/site";

const title = "TuningWorld — автоаксесуари та тюнінг для вашого авто";
const description =
  "Автоаксесуари та тюнінг TuningWorld: дефлектори, килимки, хром-накладки й багажники, підібрані під марку та модель вашого авто. Доставка по Україні.";

export async function generateMetadata(_props: unknown, parent: ResolvingMetadata): Promise<Metadata> {
  // A page-level openGraph replaces the layout's whole object, so siteName, locale and the site-wide
  // share image (app/opengraph-image.png) are passed on.
  const images = (await parent).openGraph?.images;
  return {
    // The root page shares its route segment with the root layout, so the layout's
    // title.template does not apply here — set a complete, brand-inclusive title.
    title: { absolute: title },
    description,
    alternates: { canonical: "/" },
    openGraph: {
      type: "website",
      siteName: site.name,
      locale: "uk_UA",
      url: "/",
      title,
      description,
      ...(images ? { images } : {}),
    },
  };
}

export default async function Page() {
  const [promos, faq, selector, allMakes, allBrands, productCount, newProducts, saleProducts, popularProducts, topCategories] =
    await Promise.all([
      getPromos(),
      getFaq(),
      getSelectorData(),
      getMakes(),
      getBrands(),
      countProducts(),
      getNewProducts(12),
      getSaleProducts(12),
      getPopularProducts(12),
      getTopCategories(),
    ]);

  const { makes, categories } = selector;

  const newItems = toCardList(newProducts);
  const saleItems = toCardList(saleProducts);
  const popularItems = toCardList(popularProducts);

  const categoryTiles = await Promise.all(
    topCategories.map(async (category) => ({
      slug: category.slug,
      name: category.name,
      illustration: category.illustration,
      count: await getCategoryProductCount(category.id),
    })),
  );

  const makeOptions = allMakes.map((make) => ({ slug: make.slug, name: make.name }));

  const popularMakeTiles = await Promise.all(
    allMakes
      .filter((make) => make.popular)
      .map(async (make) => ({ slug: make.slug, name: make.name, modelCount: (await getModels(make.id)).length })),
  );

  const popularBrandTiles = allBrands
    .filter((brand) => brand.popular)
    .map((brand) => ({ slug: brand.slug, name: brand.name, country: brand.country }));

  const latestArticles = [...articles].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);

  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };

  return (
    <>
      <Hero
        makes={makes}
        categories={categories}
        productCount={productCount}
        makeCount={allMakes.length}
        brandCount={allBrands.length}
      />

      <div className="container-page pt-8 lg:pt-10">
        <BenefitsBar />
      </div>

      <section className="container-page py-10 lg:py-14">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[17.5rem_minmax(0,1fr)] lg:gap-10">
          <aside className="hidden space-y-6 lg:block">
            <CategorySidebar />
            <MakesCard makes={makeOptions} />
          </aside>

          <div className="min-w-0 space-y-12">
            <div>
              <SectionHeading
                title="Товари для вашого авто"
                action={{ label: "Увесь каталог", href: "/catalog" }}
                className="mb-5"
              />
              <ProductTabs newItems={newItems} saleItems={saleItems} popularItems={popularItems} />
            </div>

            <div>
              <SectionHeading
                title="Популярні категорії"
                action={{ label: "Усі категорії", href: "/catalog" }}
                className="mb-5"
              />
              <CategoryTiles items={categoryTiles} />
            </div>
          </div>
        </div>
      </section>

      <Promotions promos={promos} />
      <MakeTiles items={popularMakeTiles} />
      <HowItWorks />
      <BrandTiles items={popularBrandTiles} />
      <BlogTeasers articles={latestArticles} />
      <HomeFaq items={faq} />
      <SeoText />

      <JsonLd data={[organizationJsonLd(), websiteJsonLd(), faqJsonLd]} />
    </>
  );
}
