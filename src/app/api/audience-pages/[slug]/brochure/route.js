import "base/models/registerModels";
import AudiencePage from "base/models/AudiencePage";
import { brochureRouteHandlers } from "@/lib/brochureRoute";
import { audiencePageBySlug } from "base/utils/targetAudience";

/**
 * بروشورِ صفحه‌ی مخاطب (/audience/<slug>) — همان پیاده‌سازیِ بروشورِ برند و ورزش.
 * صفحه‌ها ثابت‌اند (AUDIENCE_PAGES)، پس سند با اولین درخواست ساخته می‌شود؛ اسلاگِ
 * ناشناخته هیچ سندی نمی‌سازد و ۴۰۴ می‌گیرد.
 */
const handlers = brochureRouteHandlers({
  Model: AudiencePage,
  param: "slug",
  permission: "audiencePages.edit",
  noun: "مخاطب",
  revalidateTags: ["audience-pages"],
  find: (slug) => {
    const page = audiencePageBySlug(slug);
    return page
      ? AudiencePage.findOneAndUpdate(
          { slug },
          { $setOnInsert: { slug, title: page.audience } },
          { upsert: true, new: true },
        )
      : null;
  },
});

export const GET = handlers.GET;
export const PUT = handlers.PUT;
