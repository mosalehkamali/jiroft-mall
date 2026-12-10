import { ProductReviewCount, ProductReviewsContent, ReviewsLoading } from "./DeferredProductReviews";
import { Suspense } from "react";
import ProductClientSection from "./ProductClientSection";
import ProductTabs from "./ProductTabs";
import ProductShare from "./ProductShare";
import ProductExploreNav from "./ProductExploreNav";
import RelatedProducts from "./RelatedProducts";
import ProductAssurance from "./ProductAssurance";
import ProductTopItems from "./ProductTopItems";
import { isFeatureEnabled } from "@/lib/features";
import mobileTabStyles from "./MobileProductTabs.module.css";

// فیلدهای سفارشیِ عمومی (store.config.js) کنارِ ویژگی‌های دسته در جدولِ مشخصات
const customFieldRows = (fields = []) =>
  fields.map((f) => ({
    name: `custom:${f.key}`,
    label: f.label,
    value: f.type === "boolean" ? (f.value ? "بله" : "خیر") : f.value,
  }));

const ProductTemplate = ({ product, reviewsPromise, rate, topItems = null }) => {
  // آیتم‌های بالای صفحه (تنظیماتِ محصول) — زیرِ نام، جای توضیحِ کوتاه
  const topSection = topItems?.items?.length
    ? <ProductTopItems items={topItems.items} entities={topItems.entities} />
    : null;

  const technicalStats = isFeatureEnabled("technicalStats")
    ? {
        productStats: product.technicalStats || [],
        categoryStats: product.category?.technicalStats || [],
        color: product.color,
      }
    : null;

  return (
    <div className="min-h-screen bg-background">
      <div className="site-container pt-6 md:pt-8">
        <div>
          {/* Gallery + Info — coupled via client state */}
          <ProductClientSection product={product} topSection={topSection} />

          {/* Tabs */}
          <div className="mt-10 sm:mt-12 md:mt-16">
            <ProductTabs
              description={product.longDescription}
              attributes={[...(product.attributes || []), ...customFieldRows(product.customFieldsView)]}
              technicalStats={technicalStats}
              targetAudience={product.targetAudience}
              customTab={product.category?.customTab}
              customTabItemIds={product.customTabItems || []}
              reviewCount={<Suspense fallback={null}><ProductReviewCount reviewsPromise={reviewsPromise} /></Suspense>}
              mobileReviewCount={<Suspense fallback={null}><ProductReviewCount reviewsPromise={reviewsPromise} className={mobileTabStyles.count} /></Suspense>}
              reviewsPanel={<Suspense fallback={<ReviewsLoading />}><ProductReviewsContent productId={product._id} reviewsPromise={reviewsPromise} /></Suspense>}
            />
          </div>
          <div className="mt-10 flex flex-col gap-4 pb-8 sm:mt-12 sm:gap-6 md:mt-16 md:pb-10">
            <ProductAssurance />
            <ProductShare />
            <ProductExploreNav product={product} />
          </div>
        </div>
      </div>
      <Suspense fallback={null}>
        <RelatedProducts productId={product._id} rate={rate} />
      </Suspense>
    </div>
  );
};

export default ProductTemplate;
