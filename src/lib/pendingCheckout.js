/**
 * src/lib/pendingCheckout.js
 *
 * نگهداری موقت اطلاعات صفحه «ثبت سفارش» (آدرس، روش پرداخت، کوپن، توضیحات)
 * در sessionStorage تا زمان تکمیل پرداخت.
 *
 * سفارش فقط پس از ثبت موفق پرداخت/اقساط در سرور ساخته می‌شود؛ بنابراین تا آن
 * لحظه کاربر می‌تواند به سبد برگردد، آن را تغییر دهد و دوباره ادامه دهد.
 */

import { NEEDS_ADDRESS } from "@/lib/commerce";

const KEY = "pendingCheckout";

export function savePendingCheckout(data) {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(
    KEY,
    JSON.stringify({ ...data, savedAt: Date.now() }),
  );
}

export function getPendingCheckout() {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.paymentMethod) return null;
    if (NEEDS_ADDRESS && !parsed.addressId && !parsed.addressSnapshot) return null;
    return parsed;
  } catch {
    return null;
  }
}

// مهلتِ پرداخت روی سرور: ONLINE_ORDER_TTL_MIN در services/onlinePayment.service.js
const ROZ_TTL_MS = 30 * 60000;

/**
 * سفارشِ رزپرداختی که منتظرِ کد پیامکی است — تا با تازه‌شدنِ صفحه (یا رفتن به
 * پیامک‌ها در موبایل) فرمِ کد گم نشود. null = پاک شود. ذخیره‌ی دوباره‌ی مرحله‌ی
 * «ثبت سفارش» هم آن را کنار می‌گذارد، چون سبد ممکن است عوض شده باشد.
 */
export function setPendingRozOrder(orderId) {
  const pending = getPendingCheckout();
  if (pending) savePendingCheckout({ ...pending, roz: orderId ? { orderId, at: Date.now() } : null });
}

export function getPendingRozOrder() {
  const pending = getPendingCheckout();
  if (pending?.paymentMethod !== "ROZPARDAKHT" || !pending.roz) return null;
  return Date.now() - pending.roz.at < ROZ_TTL_MS ? pending.roz.orderId : null;
}

export function clearPendingCheckout() {
  if (typeof window === "undefined") return;
  sessionStorage.removeItem(KEY);
}
