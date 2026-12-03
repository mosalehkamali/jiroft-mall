import { sanitizeArticleBlocks } from "@/lib/articleValidation";

/**
 * بروشور (Brand.brochure و Sport.brochure — همان BrochureSchema): محتوای بلوکیِ
 * تمام‌صفحه‌ی صاحبش. نامِ فایل از برند مانده، چون بروشورِ ورزش همین قواعد را
 * عیناً دوباره استفاده می‌کند.
 *
 * همان بلوک‌های مقاله است (همان sanitizeArticleBlocks)، ولی بدونِ فیلدهای مقاله
 * (دسته، برچسب، نامک، سئو) — بروشور آدرسِ عمومیِ خودش را ندارد و روی همان آدرسِ
 * صاحبش رندر می‌شود. فقط دو وضعیت دارد و فقط «published» عمومی است.
 */
export const BRAND_BROCHURE_STATUSES = ["draft", "published"];

export function sanitizeBrandBrochure(value, errors) {
  const source = value && typeof value === "object" && !Array.isArray(value) ? value : {};
  const status = BRAND_BROCHURE_STATUSES.includes(source.status) ? source.status : "draft";
  if (source.status !== undefined && !BRAND_BROCHURE_STATUSES.includes(source.status)) {
    errors.status = "وضعیت بروشور نامعتبر است";
  }
  const blocks = sanitizeArticleBlocks(source.blocks ?? [], errors);
  return { status, blocks, updatedAt: new Date() };
}

// Pure helpers live in brochureOwners.js so client components can import them without mongoose.
export { isBrochureLive, brochureStatusOf } from "@/lib/brochureOwners";
