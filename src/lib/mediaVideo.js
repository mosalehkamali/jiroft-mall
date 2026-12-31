// Shared rules for the few places that accept short looping videos (top banner, hero slides).
export const VIDEO_MAX_BYTES = 15 * 1024 * 1024;
export const VIDEO_ACCEPT = "video/mp4,video/webm";
// The phone/desktop split used for breakpoint variants (Tailwind's md).
export const MOBILE_QUERY = "(max-width: 767px)";
export const DESKTOP_QUERY = "(min-width: 768px)";

const VIDEO_EXT = /\.(mp4|webm)$/i;

/** A stored media URL is a video when its file is .mp4 / .webm. */
export function isVideoUrl(url) {
  if (typeof url !== "string" || !url) return false;
  try {
    return VIDEO_EXT.test(new URL(url, url.startsWith("/api/media/") ? "https://local.invalid" : undefined).pathname);
  } catch {
    return false;
  }
}

/** An upload is a video by its type, or by its name when the browser sends no type. */
export function isVideoFile({ type = "", name = "" } = {}) {
  return type === "video/mp4" || type === "video/webm" || VIDEO_EXT.test(name);
}
