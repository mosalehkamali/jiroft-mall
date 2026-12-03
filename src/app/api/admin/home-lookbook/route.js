import { NextResponse } from "next/server";
import connectToDB from "base/configs/db";
import "base/models/registerModels";
import Product from "base/models/Product";
import SiteSetting from "base/models/SiteSetting";
import { HOME_LOOKBOOK_KEY, sanitizeLookbook } from "@/lib/homeLookbook";
import { revalidateContent } from "@/lib/revalidate";
import requireAdminPermission from "@/lib/requireAdminPermission";

/**
 * استندِ استایل‌های صفحه‌ی اصلی.
 *   GET → اسلایدها، با خلاصه‌ی محصولِ هر تولتیپ برای پنل
 *   PUT → { slides } — کلِ فهرست جایگزین می‌شود
 */

// تولتیپ‌ها با محصولِ خلاصه؛ محصولِ ناموجود/غیرفعال کنار گذاشته می‌شود
async function withProducts(slides, productIds) {
  const docs = productIds.length
    ? await Product.find({ _id: { $in: productIds }, isActive: true }).select("_id name mainImage").lean()
    : [];
  const byId = new Map(docs.map((p) => [String(p._id), { _id: String(p._id), label: p.name, image: p.mainImage || null }]));
  return slides.map((s) => ({
    ...s,
    hotspots: s.hotspots.map((h) => ({ ...h, product: byId.get(h.product) })).filter((h) => h.product),
  }));
}

export async function GET() {
  const { denied } = await requireAdminPermission("homeProductSliders.view");
  if (denied) return denied;
  try {
    await connectToDB();
    const setting = await SiteSetting.findOne({ key: HOME_LOOKBOOK_KEY }).lean();
    const { slides, productIds } = sanitizeLookbook(setting?.value);
    return NextResponse.json({ slides: await withProducts(slides, productIds) });
  } catch (err) {
    console.error("home-lookbook GET error:", err);
    return NextResponse.json({ error: "خطای سرور" }, { status: 500 });
  }
}

export async function PUT(req) {
  const { denied } = await requireAdminPermission("homeProductSliders.edit");
  if (denied) return denied;
  try {
    const body = await req.json().catch(() => null);
    if (!Array.isArray(body?.slides)) {
      return NextResponse.json({ error: "فهرست اسلایدها معتبر نیست" }, { status: 400 });
    }
    await connectToDB();
    const { slides, productIds } = sanitizeLookbook(body.slides);
    const resolved = await withProducts(slides, productIds);
    // آنچه ذخیره می‌شود دقیقاً همان است که پنل و سایت نشان می‌دهند
    const stored = resolved.map((s) => ({ ...s, hotspots: s.hotspots.map((h) => ({ ...h, product: h.product._id })) }));

    await SiteSetting.findOneAndUpdate(
      { key: HOME_LOOKBOOK_KEY },
      { value: stored },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    revalidateContent(["home-lookbook"]);
    return NextResponse.json({ slides: resolved });
  } catch (err) {
    console.error("home-lookbook PUT error:", err);
    return NextResponse.json({ error: "خطای سرور" }, { status: 500 });
  }
}
