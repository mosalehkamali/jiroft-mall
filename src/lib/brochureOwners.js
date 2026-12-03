/**
 * صاحبانِ بروشور — هر جایی که یک بروشورِ تمام‌صفحه می‌تواند جای محتوای صفحه را
 * بگیرد. ویرایشگر، کارت، پیش‌نمایش و روتِ API همه از همین جدول می‌خوانند، پس
 * بروشورِ ورزش *همان* سیستمِ بروشورِ برند است، نه نسخه‌ی دومی از آن.
 *
 * ماژولِ ساده و بدونِ import: هم سمتِ سرور (روت، پیش‌نمایش) هم کلاینت (ویرایشگر،
 * کارت) آن را می‌خوانند.
 */
export const BROCHURE_OWNERS = {
  brand: {
    noun: "برند",
    permission: "brands.edit",
    api: (id) => `/api/brands/${id}/brochure`,
    editor: (id) => `/p-admin/admin-brands/${id}/brochure`,
    preview: (id) => `/p-admin/admin-brands/${id}/brochure/preview`,
    back: (id) => `/p-admin/admin-brands/edit/${id}`,
    // الگوی manifest برای canAccessAdminRoute (همان کلیدِ ADMIN_ROUTE_PERMISSIONS).
    editorRoute: "/p-admin/admin-brands/[brandId]/brochure",
  },
  sport: {
    noun: "ورزش",
    permission: "sports.edit",
    api: (id) => `/api/sports/${id}/brochure`,
    editor: (id) => `/p-admin/admin-sports/${id}/brochure`,
    preview: (id) => `/p-admin/admin-sports/${id}/brochure/preview`,
    back: (id) => `/p-admin/admin-sports/edit/${id}`,
    editorRoute: "/p-admin/admin-sports/[sportId]/brochure",
  },
  // صفحه‌ی مخاطب (مردانه/زنانه/بچگانه) — id همان اسلاگِ ثابتِ صفحه است.
  audience: {
    noun: "مخاطب",
    permission: "audiencePages.edit",
    api: (slug) => `/api/audience-pages/${slug}/brochure`,
    editor: (slug) => `/p-admin/admin-pages/audience/${slug}/brochure`,
    preview: (slug) => `/p-admin/admin-pages/audience/${slug}/brochure/preview`,
    back: () => "/p-admin/admin-pages?tab=audience",
    editorRoute: "/p-admin/admin-pages/audience/[slug]/brochure",
    publicPath: (slug) => `/audience/${slug}`,
  },
};

/** آدرسِ عمومیِ صفحه‌ای که بروشور جای محتوایش می‌نشیند. */
export const brochurePublicPath = (owner, slug) =>
  slug ? (BROCHURE_OWNERS[owner]?.publicPath?.(slug) ?? `/${slug}`) : null;

export const brochureOwner = (owner) => {
  const config = BROCHURE_OWNERS[owner];
  if (!config) throw new Error(`Unknown brochure owner: ${owner}`);
  return config;
};

// These two live here, not in brandBrochure.js, because client components need them:
// brandBrochure.js imports the validator, and through it mongoose, which breaks the browser build.

/** بروشور فقط وقتی جای صفحه‌ی صاحبش را می‌گیرد که منتشر شده و دست‌کم یک بلوک داشته باشد. */
export function isBrochureLive(brochure) {
  return brochure?.status === "published" && Array.isArray(brochure.blocks) && brochure.blocks.length > 0;
}

/**
 * وضعیتی که کارتِ بروشور در فرمِ صاحبش نشان می‌دهد: draft/published، یا null وقتی
 * بروشوری با بلوک وجود ندارد («بدون بروشور»).
 */
export function brochureStatusOf(brochure) {
  return Array.isArray(brochure?.blocks) && brochure.blocks.length ? brochure.status : null;
}
