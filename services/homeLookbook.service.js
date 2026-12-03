import "base/models/registerModels";
import { unstable_cache } from "next/cache";
import connectToDB from "base/configs/db";
import SiteSetting from "base/models/SiteSetting";
import { getCachedRate } from "@/lib/Exchangerate";
import { buildSliderList } from "base/services/product.service";
import { HOME_LOOKBOOK_KEY, sanitizeLookbook } from "@/lib/homeLookbook";

/**
 * استندِ استایل‌های صفحه‌ی اصلی. محصولاتِ تولتیپ‌ها از همان مسیرِ اسلایدرهای محصول
 * می‌گذرند (buildSliderList → فیلدهای عمومی + قیمتِ لیستی)؛ تولتیپِ محصولِ حذف‌شده یا
 * غیرفعال حذف می‌شود و اسلاید سر جایش می‌ماند.
 */
export const getHomeLookbook = unstable_cache(
  async () => {
    await connectToDB();
    const setting = await SiteSetting.findOne({ key: HOME_LOOKBOOK_KEY }).lean();
    const { slides, productIds } = sanitizeLookbook(setting?.value);
    if (!slides.length) return [];

    const products = (await buildSliderList(productIds, await getCachedRate())) || [];
    const byId = new Map(products.map((p) => [String(p._id), p]));

    return JSON.parse(JSON.stringify(slides.map((slide) => ({
      image: slide.image,
      hotspots: slide.hotspots
        .map((h) => ({ ...h, product: byId.get(h.product) }))
        .filter((h) => h.product),
    }))));
  },
  ["home-lookbook-v1"],
  { revalidate: 10800, tags: ["products", "home-lookbook"] }
);
