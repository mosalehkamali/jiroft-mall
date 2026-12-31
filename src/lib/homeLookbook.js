/**
 * استندِ استایل‌های صفحه‌ی اصلی (lookbook) — بخش‌های خالص، مشترکِ سرور و کلاینت.
 *
 * داده: SiteSetting[HOME_LOOKBOOK_KEY] = [{ image, hotspots: [{ x, y, dir, product }] }]
 *   x / y درصدی از عرض / ارتفاعِ خودِ تصویر‌اند، dir جهتِ خط و کارت از نقطه.
 */

export const HOME_LOOKBOOK_KEY = "home_lookbook";
export const HOTSPOT_DIRS = ["up-right", "up-left", "down-right", "down-left"];

const MAX_SLIDES = 30;
const MAX_HOTSPOTS = 10;
const OBJECT_ID = /^[a-f0-9]{24}$/i;
const round = (n, d = 3) => Math.round(n * 10 ** d) / 10 ** d;
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

/** ورودیِ ادمین → داده‌ی قابل‌ذخیره. هر چیزِ نامعتبر بی‌صدا کنار گذاشته می‌شود. */
export function sanitizeLookbook(raw) {
  const slides = [];
  const productIds = new Set();
  for (const slide of Array.isArray(raw) ? raw.slice(0, MAX_SLIDES) : []) {
    const image = typeof slide?.image === "string" ? slide.image.trim() : "";
    if (!/^(?:https?:\/\/|\/api\/media\/)/i.test(image) || image.length > 2048) continue;
    const hotspots = [];
    for (const h of Array.isArray(slide.hotspots) ? slide.hotspots.slice(0, MAX_HOTSPOTS) : []) {
      const x = Number(h?.x);
      const y = Number(h?.y);
      const product = String(h?.product?._id || h?.product || "");
      if (!Number.isFinite(x) || !Number.isFinite(y) || !HOTSPOT_DIRS.includes(h.dir) || !OBJECT_ID.test(product)) continue;
      hotspots.push({ x: round(clamp(x, 0, 100), 2), y: round(clamp(y, 0, 100), 2), dir: h.dir, product });
      productIds.add(product);
    }
    slides.push({ image, hotspots });
  }
  return { slides, productIds: [...productIds] };
}

/** فاصله‌ی علامت‌دارِ اسلایدِ index از جلو، در بازه‌ی [-n/2, n/2). مثبت = سمتِ راست (بعدی). */
export function wrapOffset(index, rotation, n) {
  const d = (((index - rotation) % n) + n) % n;
  return d >= n / 2 ? d - n : d;
}

/**
 * جای یک اسلاید بر حسبِ فاصله‌اش از جلو.
 *   x: کسری از عرضِ صحنه نسبت به وسط · y: پیکسل، مثبت = پایین‌تر (جلوتر روی استند)
 *   z: z-index · بقیه برای transform/filter
 */
export function lookbookLayout(offset, n, mobile) {
  if (mobile) {
    const near = Math.min(Math.abs(offset), 1);
    const abs = Math.abs(offset);
    return {
      x: round(offset * 0.36),
      y: round(-near * 16),
      scale: round(1 - Math.min(abs, 1.5) * 0.3),
      blur: round(near * 2.4),
      brightness: round(1 - near * 0.08),
      z: Math.round(50 - abs * 20),
      opacity: round(clamp(1 - (abs - 1) * 2, 0, 1)),
    };
  }
  const angle = (offset * 2 * Math.PI) / n;
  const cos = Math.cos(angle);
  const depth = (1 - cos) / 2; // 0 جلو … 1 پشت
  const scale = 1 - depth * 0.32;
  return {
    // ضرب در scale همان پرسپکتیو است: عقبی‌ها به وسط نزدیک‌ترند و از پشتِ کناری‌ها پیدا می‌شوند
    x: round(Math.sin(angle) * 0.36 * scale),
    y: round(cos * 44),
    scale: round(scale),
    blur: round(depth ** 1.3 * 4),
    brightness: round(1 - depth * 0.12),
    z: Math.round(50 + cos * 30),
    opacity: 1,
  };
}
