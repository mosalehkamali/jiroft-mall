/**
 * «آیتم‌های بالای صفحه»ی محصول برای صفحه‌ی محصول.
 *
 * topItems روی Product `select:false` است، پس getProductBySlug (و هر فهرستی) آن را
 * حمل نمی‌کند؛ این تنها خواندنِ عمومی است. خودِ آیتم‌ها زیرِ تگِ `products` کش
 * می‌شوند (هر ذخیره‌ی تنظیمات همان تگ را پاک می‌کند). موجودیت‌های بلوک‌های مودال
 * (محصول، مقاله، …) کش نمی‌شوند — قیمت‌ها و وضعیتِ انتشار باید تازه باشند — و فقط
 * برای آیتمی خوانده می‌شوند که واقعاً مودال دارد.
 */
import mongoose from "mongoose";
import { unstable_cache } from "next/cache";
import connectToDB from "base/configs/db";
import Product from "base/models/Product";
import { resolveArticleEntities } from "base/services/publicArticle.service";
import { topItemIsActive } from "@/lib/productTopItems";

const readTopItems = unstable_cache(
  async (productId) => {
    if (!mongoose.isValidObjectId(productId)) return [];
    await connectToDB();
    const doc = await Product.findById(productId).select("topItems").lean();
    const items = Array.isArray(doc?.topItems) ? doc.topItems : [];
    // بلوک‌های مودالِ آیتمی که رفتارش دیگر «مودال» نیست به صفحه نمی‌روند (در دیتابیس می‌مانند).
    return JSON.parse(JSON.stringify(items.map((item) => ({
      ...item,
      blocks: item.action === "modal" && Array.isArray(item.blocks) ? item.blocks : [],
    }))));
  },
  ["product-top-items-v1"],
  { revalidate: 10800, tags: ["products"] },
);

/** { items, entities: { [itemId]: entities } } یا null وقتی آیتمی نیست. */
export async function getProductTopItems(productId) {
  const items = await readTopItems(String(productId || ""));
  if (!items.length) return null;

  const entities = Object.fromEntries(await Promise.all(
    items
      .filter((item) => item.action === "modal" && topItemIsActive(item))
      .map(async (item) => [item.id, JSON.parse(JSON.stringify(await resolveArticleEntities({ blocks: item.blocks }) ?? null))]),
  ));
  return { items, entities };
}
