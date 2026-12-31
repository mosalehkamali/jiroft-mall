import { VIDEO_ACCEPT, VIDEO_MAX_BYTES, isVideoFile, isVideoUrl } from "./mediaVideo.js";

export const TOP_BANNER_KEY = "store_top_banner";
export const TOP_BANNER_FOLDER = "store-top-banner";
// mobileImage is optional (older saved banners have none); without it phones get `image`.
// href is optional: an empty link renders the banner without a link.
export const EMPTY_TOP_BANNER = { enabled: false, image: "", mobileImage: "", href: "" };

export const TOP_BANNER_ACCEPT = `image/jpeg,image/png,image/webp,image/avif,image/gif,${VIDEO_ACCEPT}`;
export const TOP_BANNER_VIDEO_MAX_BYTES = VIDEO_MAX_BYTES;
export const isTopBannerVideo = isVideoUrl;

/**
 * Upload types the banner folder accepts on top of the shared image list:
 * "gif" | "video" | null. Browsers sometimes send an empty type, so the name decides then.
 */
export function topBannerExtraUploadKind({ type = "", name = "" } = {}) {
  if (type === "image/gif" || /\.gif$/i.test(name)) return "gif";
  if (isVideoFile({ type, name })) return "video";
  return null;
}

function validUrl(value, allowPath) {
  if (typeof value !== "string" || value.length > 2000 || /[\\\s]/u.test(value)) return false;
  if (allowPath && value.startsWith("/") && !value.startsWith("//")) return true;
  if (/^\/api\/media\/[a-f0-9]{24}\.(jpg|png|webp|avif|svg|mp4|webm|gif)$/.test(value)) return true;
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
