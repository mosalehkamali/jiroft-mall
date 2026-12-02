import { notFound } from "next/navigation";
import storeConfig from "base/store.config";
import { listingPage, listingCanonical } from "@/lib/seo/listingPagination";
import ProductListClient from "@/components/templates/products/ProductListClient";
import SportHero from "@/components/templates/sports/SportHero";
import ActiveFiltersLine from "@/components/templates/products/ActiveFiltersLine";
import TaxonomyBreadcrumbs from "@/components/seo/TaxonomyBreadcrumbs";
import BrandBrochure from "@/components/features/brands/BrandBrochure";
import { getAudienceProducts, getFilterableAttributes } from "base/services/product.service";
import { getPublishedAudienceBrochure } from "base/services/miniArticle.service";
import { getCachedBlockEntities } from "base/services/publicArticle.service";
import { getCachedRate } from "@/lib/Exchangerate";
import { audiencePageBySlug } from "base/utils/targetAudience";

/**
 * صفحه‌ی مخاطب (/audience/men|women|kids). با بروشورِ منتشرشده همان بروشور را
 * نشان می‌دهد (همان رندرکننده‌ی بروشورِ برند و ورزش)؛ بدونِ آن، لیستِ محصولاتِ همان
 * مخاطب با همان کامپوننت و فیلترهای /products. قاعده‌ی تطبیق همان قاعده‌ی کلِ سایت
 * است (buildStorefrontAudienceMatch): یونی سکس زیرِ مردانه و زنانه، هرگز بچگانه.
 *
 * داده‌ها با تگ‌های products / audience-pages کش و پس از ذخیره‌ی ادمین باطل می‌شوند.
 */
export const revalidate = 3600;

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/+$/, "");
const titleOf = (page) => `محصولات ${page.audience}`;

export async function generateMetadata({ params, searchParams }) {
  const page = audiencePageBySlug((await params).slug);
  if (!page) return {};
  return {
    title: titleOf(page),
    description: `مشاهده و خرید محصولات ${page.audience} ${storeConfig.brand.name}.`,
    alternates: { canonical: listingCanonical(`/audience/${page.slug}`, (await searchParams)?.page) },
  };
}

export default async function AudiencePage({ params, searchParams }) {
  const page = audiencePageBySlug((await params).slug);
  if (!page) notFound();

  const path = `/audience/${page.slug}`;
  const title = titleOf(page);
  const breadcrumbs = (
    <TaxonomyBreadcrumbs
      items={[
        { name: "خانه", href: "/", url: SITE_URL },
        { name: title, href: path, url: `${SITE_URL}${path}` },
      ]}
    />
  );

  // بروشورِ منتشرشده جای لیست را می‌گیرد؛ آدرس و متادیتا همان صفحه‌ی مخاطب است.
  const brochureBlocks = await getPublishedAudienceBrochure(page.slug);
  if (brochureBlocks) {
    const entities = await getCachedBlockEntities(brochureBlocks);
    return <BrandBrochure blocks={brochureBlocks} entities={entities} brandName={title} breadcrumbs={breadcrumbs} />;
  }

  const pageNumber = listingPage((await searchParams)?.page);
  const offset = (pageNumber - 1) * 20;
  const [listing, rate, filterableAttributes] = await Promise.all([
    getAudienceProducts(page.audience, offset),
    getCachedRate(),
    getFilterableAttributes(),
  ]);
  if (pageNumber > 1 && offset >= listing.totalResults) notFound();

  return (
    <>
      <SportHero
        title={title}
        headerExtra={<ActiveFiltersLine filterableAttributes={filterableAttributes} />}
      />
      {breadcrumbs}
      <div className="site-container py-6 md:py-8">
        <ProductListClient
          key={pageNumber}
          initialOffset={offset}
          products={listing.products}
          totalResults={listing.totalResults}
          rate={rate}
          filterableAttributes={filterableAttributes}
          listingFilter={{ targetAudience: page.audience }}
        />
      </div>
    </>
  );
}
