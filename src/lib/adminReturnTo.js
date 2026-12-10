import { safeRedirectPath } from "./safeRedirect.js";

/**
 * «برگشت به صفحه‌ی قبل» پس از ساخت/ویرایشِ محصول. صفحه‌ی مبدأ (فهرستِ محصولات،
 * صفحه‌ی دسته، محصولاتِ سری…) خودش را در `?from=` می‌گذارد؛ چون لینک است، در تبِ
 * جدید هم کار می‌کند — جایی که history.back() چیزی برای برگشتن ندارد.
 */
export const RETURN_PARAM = "from";

export function withReturnTo(href, from) {
  if (!from) return href;
  return `${href}${href.includes("?") ? "&" : "?"}${RETURN_PARAM}=${encodeURIComponent(from)}`;
}

/** فقط مسیرهای خودِ پنل؛ هر چیزِ دیگری (دامنه‌ی بیرونی، //evil) → fallback. */
export function readReturnTo(value, fallback) {
  const path = safeRedirectPath(value);
  return path === "/p-admin" || path.startsWith("/p-admin/") || path.startsWith("/p-admin?") ? path : fallback;
}

/** مقصدِ برگشت از آدرسِ فعلیِ مرورگر (فقط سمتِ کلاینت). */
export function returnToFromLocation(fallback) {
  if (typeof window === "undefined") return fallback;
  return readReturnTo(new URLSearchParams(window.location.search).get(RETURN_PARAM), fallback);
}
