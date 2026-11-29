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

export const getStripCategories = unstable_cache(async () => {
  await connectToDB();
  const categories = await Category.find({}).select("title slug icon sport")
    .populate("sport", "slug").sort({ order: 1, _id: 1 }).lean();
  return JSON.parse(JSON.stringify(categories));
}, ["home-category-strip"], { tags: ["categories", "sports"], revalidate: 3600 });
