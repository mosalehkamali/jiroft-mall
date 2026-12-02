import mongoose from "mongoose";
import { BrochureSchema } from "base/models/articleSchemas";
import { AUDIENCE_PAGES } from "base/utils/targetAudience";

/**
 * صفحه‌ی مخاطب (/audience/<slug>) — فقط بروشورش ذخیره می‌شود؛ مجموعه‌ی صفحه‌ها ثابت
 * است (AUDIENCE_PAGES) و سند با اولین بازکردنِ ویرایشگر ساخته می‌شود. بدونِ بروشورِ
 * منتشرشده، صفحه لیستِ محصولاتِ همان مخاطب را نشان می‌دهد.
 *
 * `title`/`slug` همان نام‌هایی‌اند که روت و ویرایشگرِ مشترکِ بروشور از برند و ورزش
 * می‌خوانند، پس این صفحه بدونِ شاخه‌ی ویژه از همان سیستم استفاده می‌کند.
 */
const schema = new mongoose.Schema(
  {
    slug: {
      type: String,
      enum: AUDIENCE_PAGES.map((page) => page.slug),
      required: true,
      unique: true,
    },
    title: { type: String, required: true },
    brochure: { type: BrochureSchema, default: undefined, select: false },
  },
  { timestamps: true },
);

export default mongoose.models.AudiencePage || mongoose.model("AudiencePage", schema);
