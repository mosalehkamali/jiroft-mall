import { revalidatePath } from "next/cache";
import requireAdminPermission from "@/lib/requireAdminPermission";
import { revalidateContent } from "@/lib/revalidate";
import { GALLERY_KEY, getGallery, getGalleryCategories } from "base/services/homeHighlights.service";
import connectToDB from "base/configs/db";
import SiteSetting from "base/models/SiteSetting";

export async function GET() {
  const { denied } = await requireAdminPermission("homeHighlights.view");
  if (denied) return denied;
  const [settings, categories] = await Promise.all([getGallery(), getGalleryCategories()]);
  return Response.json({ ...settings, categories });
}

export async function PUT(request) {
  const { denied } = await requireAdminPermission("homeHighlights.edit");
  if (denied) return denied;
  const body = await request.json().catch(() => null);
  if (typeof body?.enabled !== "boolean" || !Array.isArray(body.items)) {
    return Response.json({ error: "تنظیمات گالری معتبر نیست." }, { status: 400 });
  }
  const categories = await getGalleryCategories();
  const ids = new Set(categories.map(category => category._id));
  const items = [];
  for (const item of body.items) {
    if (!ids.delete(item?.categoryId) || typeof item.image !== "string" ||
        item.image.length > 2048 || (item.image && !/^(?:https:\/\/|\/api\/media\/)/i.test(item.image))) {
      return Response.json({ error: "دسته یا تصویر نامعتبر است. هر دسته را یک بار انتخاب کنید." }, { status: 400 });
    }
    items.push({ categoryId: item.categoryId, image: item.image });
  }
  const value = { enabled: body.enabled, items };
  await connectToDB();
  await SiteSetting.findOneAndUpdate({ key: GALLERY_KEY }, { value }, { upsert: true });
  revalidateContent([GALLERY_KEY]);
  revalidatePath("/");
  return Response.json({ ...value, categories });
}
