import { unstable_cache } from "next/cache";
import connectToDB from "base/configs/db";
import Category from "base/models/Category";
import SiteSetting from "base/models/SiteSetting";

export const HIGHLIGHTS_KEY = "home-highlights";

export const getHighlights = unstable_cache(async () => {
  await connectToDB();
  const setting = await SiteSetting.findOne({ key: HIGHLIGHTS_KEY }).lean();
  return setting?.value ?? { cards: [], showCategories: true };
}, ["home-highlights"], { tags: [HIGHLIGHTS_KEY], revalidate: 3600 });

export const getGalleryCategories = unstable_cache(async () => {
  await connectToDB();
  const categories = await Category.find({}).select("title slug image icon sport")
    .populate("sport", "slug").sort({ order: 1, _id: 1 }).lean();
  return JSON.parse(JSON.stringify(categories));
}, ["home-gallery-categories"], { tags: ["categories", "sports"], revalidate: 3600 });

export const GALLERY_KEY = "home-category-gallery";
export const getGallery = unstable_cache(async () => {
  await connectToDB();
  const setting = await SiteSetting.findOne({ key: GALLERY_KEY }).lean();
  if (setting) return setting.value;
  // Preserve the existing storefront selection until the first gallery save.
  const [legacy, categories] = await Promise.all([getHighlights(), getGalleryCategories()]);
  return { enabled: legacy.showCategories !== false, items: categories.map(category => ({ categoryId: category._id, image: "" })) };
}, [GALLERY_KEY], { tags: [GALLERY_KEY, HIGHLIGHTS_KEY, "categories"], revalidate: 3600 });
