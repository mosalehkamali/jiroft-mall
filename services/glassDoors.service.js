import "base/models/registerModels";
import { unstable_cache } from "next/cache";
import connectToDB from "base/configs/db";
import Category from "base/models/Category";
import Product from "base/models/Product";
import storeConfig from "base/store.config";
import { isFeatureEnabled } from "@/lib/features";
import { categoryPath } from "@/lib/catalogPath";
import { audiencePagePath, buildStorefrontAudienceMatch } from "base/utils/targetAudience";

async function loadDoor({ label, audience, category, imagesFrom, product, image, zoom }) {
  const slugs = category ? [category] : imagesFrom;
  const categories = slugs
    ? await Category.find({ slug: { $in: slugs } }).select("slug sport").populate("sport", "slug").lean()
    : [];

  let href;
  const filter = { isActive: true, mainImage: { $nin: [null, ""] } };
  if (category) {
    if (!categories.length) return null;
    href = categoryPath(categories[0]);
  } else {
    href = isFeatureEnabled("targetAudience") ? audiencePagePath(audience) : null;
    if (!href) return null;
    filter.targetAudience = buildStorefrontAudienceMatch(audience);
  }
  if (categories.length) filter.category = { $in: categories.map((c) => c._id) };

  if (image) return { label, href, image, whole: Boolean(category), zoom: zoom || 1 };

  const pick = (where) => Product.findOne(where).select("mainImage").sort({ order: 1, createdAt: -1 }).lean();
  // محصولِ انتخابی اگر حذف یا غیرفعال شده باشد، جدیدترین محصولِ همان صفحه می‌آید
  const shown = (product && (await pick({ ...filter, slug: product }))) || (await pick(filter));
  return shown ? { label, href, image: shown.mainImage, whole: Boolean(category), zoom: zoom || 1 } : null;
}

/** تکه‌های شیشه‌ی صفحه‌ی اصلی (store.config.js → home.glassDoors)؛ تکه‌ی بی‌مقصد یا بی‌عکس حذف می‌شود. */
export const getGlassDoors = unstable_cache(
  async () => {
    await connectToDB();
    return (await Promise.all((storeConfig.home?.glassDoors || []).slice(0, 4).map(loadDoor))).filter(Boolean);
  },
  ["home-glass-doors-v4"],
  { revalidate: 3600, tags: ["products", "categories", "sports"] }
);
