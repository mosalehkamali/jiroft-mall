import { revalidatePath } from "next/cache";
import requireAdminPermission from "@/lib/requireAdminPermission";
import { revalidateContent } from "@/lib/revalidate";
import connectToDB from "base/configs/db";
import SiteSetting from "base/models/SiteSetting";
import { getHighlights, HIGHLIGHTS_KEY } from "base/services/homeHighlights.service";

export async function GET() {
  const { denied } = await requireAdminPermission("homeHighlights.view");
  if (denied) return denied;
  return Response.json(await getHighlights());
}

export async function PUT(request) {
  const { denied } = await requireAdminPermission("homeHighlights.edit");
  if (denied) return denied;
  const body = await request.json().catch(() => null);
  const validText = (value, max) => typeof value === "string" && value.trim() && value.length <= max;
  if (!Array.isArray(body?.cards) || body.cards.length > 24 ||
      !body.cards.every(card => validText(card?.title, 80) && validText(card.subtitle, 240) &&
        (card.showOnHome === undefined || typeof card.showOnHome === "boolean") &&
        (card.showOnProduct === undefined || typeof card.showOnProduct === "boolean") &&
        typeof card.icon === "string" && card.icon.length <= 2048 && (!card.icon || /^(?:https:\/\/|\/api\/media\/)/i.test(card.icon)))) {
    return Response.json({ error: "اطلاعات کارت‌ها معتبر نیست." }, { status: 400 });
  }
  const cards = body.cards.map(({ title, subtitle, icon, showOnHome = true, showOnProduct = true }) => ({
    title: title.trim(), subtitle: subtitle.trim(), icon, showOnHome, showOnProduct,
  }));

  await connectToDB();
  await SiteSetting.findOneAndUpdate({ key: HIGHLIGHTS_KEY }, { $set: { "value.cards": cards } }, { upsert: true });
  revalidateContent([HIGHLIGHTS_KEY]);
  revalidatePath("/");
  return Response.json({ cards });
}
