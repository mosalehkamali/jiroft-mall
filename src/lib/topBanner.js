export const TOP_BANNER_KEY = "store_top_banner";
export const TOP_BANNER_FOLDER = "store-top-banner";
// mobileImage is optional (older saved banners have none); without it phones get `image`.
// href is optional: an empty link renders the banner without a link.
export const EMPTY_TOP_BANNER = { enabled: false, image: "", mobileImage: "", href: "" };

export const TOP_BANNER_ACCEPT = "image/jpeg,image/png,image/webp,image/avif,image/gif,video/mp4,video/webm";
export const TOP_BANNER_VIDEO_MAX_BYTES = 15 * 1024 * 1024;

const VIDEO_EXT = /\.(mp4|webm)$/i;

/** The banner's media is a video when its file is .mp4 / .webm (ImageKit keeps the extension). */
export function isTopBannerVideo(url) {
  if (typeof url !== "string" || !url) return false;
  try {
    return VIDEO_EXT.test(new URL(url).pathname);
  } catch {
    return false;
  }
}

/**
 * Upload types the banner folder accepts on top of the shared image list:
 * "gif" | "video" | null. Browsers sometimes send an empty type, so the name decides then.
 */
export function topBannerExtraUploadKind({ type = "", name = "" } = {}) {
  if (type === "image/gif" || /\.gif$/i.test(name)) return "gif";
  if (type === "video/mp4" || type === "video/webm" || VIDEO_EXT.test(name)) return "video";
  return null;
}

function validUrl(value, allowPath) {
  if (typeof value !== "string" || value.length > 2000 || /[\\\s]/u.test(value)) return false;
  if (allowPath && value.startsWith("/") && !value.startsWith("//")) return true;
  try {
    const url = new URL(value);
    return /^https?:\/\//i.test(value) && !url.username && !url.password;
  } catch {
    return false;
  }
}

export function validateTopBanner(value) {
  if (typeof value?.enabled !== "boolean" || typeof value.image !== "string" || typeof value.href !== "string")
    return "تنظیمات بنر نامعتبر است.";
  if (value.mobileImage !== undefined && typeof value.mobileImage !== "string") return "تنظیمات بنر نامعتبر است.";
  if ((value.enabled || value.image) && !validUrl(value.image, false)) return "تصویر یا ویدیوی بنر را بارگذاری کنید.";
  if (value.mobileImage && !validUrl(value.mobileImage, false)) return "فایل موبایل بنر نامعتبر است.";
  if (value.href && !validUrl(value.href, true)) return "یک مسیر داخلی یا لینک کامل معتبر وارد کنید.";
  return "";
}
