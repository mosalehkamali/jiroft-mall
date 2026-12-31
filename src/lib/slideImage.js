// Upload folder of hero slide media (images, and MP4/WebM videos — see src/lib/mediaVideo.js).
export const SLIDE_MEDIA_FOLDER = "slides";

// A slide's optional phone image: "" (none, phones use `image`) or an absolute http(s) URL.
export function isValidSlideMobileImage(value) {
  if (value === "") return true;
  if (typeof value !== "string" || value.length > 2000 || /\s/.test(value)) return false;
  if (/^\/api\/media\/[a-f0-9]{24}\.(jpg|png|webp|avif|svg|mp4|webm|gif)$/.test(value)) return true;
  try {
    const url = new URL(value);
    return (url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password;
  } catch {
    return false;
  }
}
