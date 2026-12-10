import { cache } from "react";
import { cookies } from "next/headers";
import { verifyToken } from "base/utils/auth";
import { decodeSlugParam } from "base/utils/articleSlug";
import { getProductBySlug } from "base/services/product.service";
import { getApprovedReviews } from "base/services/comment.service";
import { getRate } from "base/services/priceEngine";
import { getProductDisplayPrice } from "base/services/productDisplayPrice.service";
import { getProductTopItems } from "base/services/productTopItems.service";
import { preloadProductImage } from "./productImageHints";
import { isFeatureEnabled } from "@/lib/features";

const NO_REVIEWS = { reviews: [], stats: { count: 0, average: 0 } };

// React.cache deduplicates metadata + page within one render only. The service's
// existing tagged cache still controls public product invalidation.
const readProductForPage = cache(async (slug) => {
  const product = await getProductBySlug(slug);
  if (product && !product.error) preloadProductImage(product);
  return product;
});

// Next gives the page and generateMetadata a Persian slug in different encodings. Without
// one spelling here React.cache misses and the product is read twice on every request.
export const getProductForPage = (slug) => readProductForPage(decodeSlugParam(slug));

export async function getProductPricingUser() {
  const token = (await cookies()).get("accessToken")?.value;
  return token ? verifyToken(token) || null : null;
}

export async function getProductPageData(slug) {
  const productPromise = getProductForPage(slug);
  // Start reviews as soon as the product resolves, but never gate the buy box on them.
  const reviewsPromise = productPromise.then(product =>
    !product || product.error ? null : isFeatureEnabled("reviews") ? getApprovedReviews(product._id) : NO_REVIEWS
  ).then(data => ({ data }), error => {
    console.error("Product reviews unavailable", error);
    return { error: true };
  });
  // Handle rejection immediately while product lookup is pending. A missing
  // product must remain a 404 even when pricing infrastructure is unavailable.
  const inputsPromise = Promise.all([getRate(), getProductPricingUser()])
    .then(([rate, user]) => ({ rate, user }), error => ({ error }));
  // «آیتم‌های بالای صفحه» (تنظیماتِ محصول). خطایشان صفحه را نمی‌شکند: بدونِ آن‌ها
  // همان توضیحِ کوتاهِ قبلی نشان داده می‌شود.
  const topItemsPromise = productPromise.then(product =>
    !product || product.error ? null : getProductTopItems(product._id)
  ).catch(error => {
    console.error("Product top items unavailable", error);
    return null;
  });
  const product = await productPromise;
  if (!product || product.error) return { product };
  const inputs = await inputsPromise;
  if (inputs.error) throw inputs.error;
  const { rate, user } = inputs;
  const [pricing, topItems] = await Promise.all([getProductDisplayPrice(product, rate, user), topItemsPromise]);
  return { product, rate, pricing, reviewsPromise, topItems, personalized: Boolean(user) };
}
