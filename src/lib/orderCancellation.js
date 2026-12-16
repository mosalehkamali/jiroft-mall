/**
 * Why an order is cancelled, as text for the admin order page. Pure.
 * order.cancellation is written by the two places that cancel an order:
 * cancelUnpaidOrder (system) and PATCH /api/admin/orders/[orderId] (admin).
 */
import { getUserFullName } from "base/utils/userName";

export function describeCancellation(order) {
  if (order?.fulfillmentStatus !== "CANCELED") return null;
  const roz = (order.payments || []).find((p) => p.method === "ROZPARDAKHT");
  let { reason, at, detail, by } = order.cancellation || {};

  // Orders cancelled before the reason was recorded: only cancelUnpaidOrder
  // ever turns a RozPardakht payment FAILED, so its time is the cancel time.
  if (!reason && roz?.status === "FAILED") {
    reason = roz.meta?.roz?.confirmAttemptedAt ? "payment_failed" : "expired";
    at = roz.updatedAt;
  }

  if (reason === "admin") return { by: getUserFullName(by) || "ادمین", reason: "لغو دستی توسط ادمین", at };
  if (reason === "payment_failed") return { by: "سیستم (خودکار)", reason: detail || "پرداخت انجام نشد", at };
  if (reason === "expired") {
    const stage = !roz ? "" : roz.meta?.roz?.confirmAttemptedAt
      ? " کد پیامکی رزپرداخت وارد شد ولی پرداخت تأیید نشد."
      : " کد پیامکی رزپرداخت برای تأیید ارسال نشد.";
    return { by: "سیستم (خودکار)", reason: `پرداخت در مهلت تعیین‌شده کامل نشد.${stage}`, at };
  }
  return { by: "نامشخص", reason: "علت لغو ثبت نشده است", at: null };
}
