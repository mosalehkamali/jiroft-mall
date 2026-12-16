import storeConfig from "base/store.config";
/**
 * services/notificationService.js
 *
 * توابع کمکی برای ساخت و واکشی اعلان‌های پنل مدیریت.
 *
 * ── ساخت اعلان (triggerها) ──
 * توابع notify* هرگز استثنا پرتاب نمی‌کنند؛ هر خطایی فقط لاگ می‌شود تا جریان
 * اصلی (ثبت سفارش / تأیید پرداخت) هیچ‌وقت به‌خاطر اعلان نشکند.
 * نوشتن یک insert تکی زیر-میلی‌ثانیه است، بنابراین await می‌شود تا روی
 * سرورلِس (Vercel) قبل از فریز شدن تابع، واقعاً ذخیره شود.
 */

import Notification, { NOTIFICATION_TYPES } from "base/models/Notification";
import { isFeatureEnabled } from "@/lib/features";
import { sendAdminNoticeEmail } from "@/lib/emailService";
import { getUserFullName } from "base/utils/userName";

/** نگاشت نوع → بخش سایدبار (برای بَج‌ها) */
export const SECTION_BY_TYPE = {
  new_order: "orders",
  new_payment: "orders",
  new_ticket: "support",
  new_comment: "support",
};

const SECTIONS = ["orders", "support"];

/* ─────────────────────────  ساخت اعلان  ───────────────────────── */

/** ساخت امن — خطا را می‌بلعد و جریان میزبان را متوقف نمی‌کند */
async function safeCreate(doc, dedupeFilter = null) {
  try {
    if (dedupeFilter) {
      await Notification.updateOne(
        dedupeFilter,
        { $setOnInsert: doc },
        { upsert: true },
      );
    } else {
      await Notification.create(doc);
    }
  } catch (err) {
    console.warn("[notificationService] خطا در ساخت اعلان:", err?.message);
  }
}

/**
 * همان خبر به ایمیلِ مدیر. بعد از ارسالِ پاسخ (after) تا مشتری منتظر SMTP نماند؛
 * بیرون از یک request (اسکریپت، تست) همان‌جا اجرا می‌شود. هرگز خطا نمی‌دهد.
 */
export async function emailAdmin(notice) {
  const send = () =>
    sendAdminNoticeEmail(notice).catch((err) => console.warn("[notificationService] خطا در ایمیل مدیر:", err?.message));
  try {
    const { after } = await import("next/server");
    after(send);
  } catch {
    await send();
  }
}

/**
 * سفارش جدید ثبت شد — یک اعلان برای هر سفارش (شناسه‌ی سفارش = شناسه‌ی اعلان).
 *
 * awaitingPayment: سفارشِ درگاه/رزپرداخت همان لحظه‌ی ثبت خبر داده می‌شود، وگرنه
 * سفارشی که مشتری پرداختش را کامل نکند هیچ‌وقت دیده نمی‌شود. ایمیلِ مدیر فقط
 * اینجا می‌رود؛ بقیه‌ی سفارش‌ها (و همین سفارش بعد از پرداخت) ایمیلِ کاملِ فاکتور
 * را از sendOrderConfirmationEmail می‌گیرند.
 */
export async function notifyNewOrder(order, { awaitingPayment = false } = {}) {
  if (!order?._id) return;
  const amount = `${Number(order.totalPrice || 0).toLocaleString("fa-IR")} ${storeConfig.commerce.currency.label}`;
  const link = `/p-admin/admin-orders/${order._id}`;
  await safeCreate(
    {
      _id: order._id,
      type: "new_order",
      message: `سفارش جدید به مبلغ ${amount} ثبت شد${awaitingPayment ? " و در انتظار پرداخت است" : ""}`,
      order: order._id,
      actor: order.user?._id || order.user || null,
      link,
    },
    { _id: order._id },
  );
  if (awaitingPayment) {
    const to = order.address?.snapshot;
    await emailAdmin({
      title: `سفارش جدید (در انتظار پرداخت) — ${order.trackingCode}`,
      emoji: "🛒",
      text: "یک سفارش ثبت شد ولی هنوز پرداخت نشده است. تا پیامِ تأیید پرداخت نیامده، ارسالش نکنید.",
      rows: [
        { label: "کد سفارش", value: order.trackingCode },
        { label: "مبلغ", value: amount },
        { label: "گیرنده", value: to?.fullName },
        { label: "تلفن", value: to?.phone },
      ],
      path: link,
    });
  }
}

/** کاربر جدید ثبت‌نام کرد (شماره تلفن یا گوگل) */
export async function notifyNewUser(user) {
  if (!user?._id) return;
  const name = getUserFullName(user, "بدون نام");
  const link = `/p-admin/users/${user._id}`;
  await safeCreate(
    { _id: user._id, type: "new_user", message: `کاربر جدید ثبت‌نام کرد: ${name}`, actor: user._id, link },
    { _id: user._id },
  );
  await emailAdmin({
    title: "کاربر جدید ثبت‌نام کرد",
    emoji: "👤",
    rows: [
      { label: "نام", value: name },
      { label: "تلفن", value: user.phone },
      { label: "ایمیل", value: user.email },
    ],
    path: link,
  });
}

/** پرداخت جدیدی برای یک سفارش ثبت یا تأیید شد */
export async function notifyNewPayment(order, payment = null, { confirmed = true } = {}) {
  if (!order?._id) return;
  const orderLabel = order.trackingCode
    ? `سفارش #${order.trackingCode}`
    : "سفارش";
  const amount = Number(payment?.amount || 0);
  const amountText = confirmed && amount
    ? ` به مبلغ ${amount.toLocaleString("fa-IR")} ${storeConfig.commerce.currency.label}`
    : "";
  const message = confirmed
    ? `پرداخت ${orderLabel}${amountText} تأیید شد`
    : `پرداخت جدید برای ${orderLabel} ثبت شد و در انتظار بررسی است`;
  const notificationId = payment?._id || null;

  const doc = {
    // شناسه‌ی رویداد پرداخت، شناسه‌ی اعلان هم هست؛ ایندکس یکتای داخلی Mongo
    // بدون نیاز به migration، ساخت هم‌زمانِ اعلان تکراری را ناممکن می‌کند.
    ...(notificationId ? { _id: notificationId } : {}),
    type: "new_payment",
    message,
    order: order._id,
    payment: notificationId,
    actor: order.user?._id || order.user || null,
    link: `/p-admin/admin-orders/${order._id}`,
  };

  // هر پرداخت فقط یک اعلان دارد؛ تأیید بعدیِ همان رسید اعلان تکراری نمی‌سازد.
  const dedupeFilter = notificationId
    ? { _id: notificationId }
    : null;
  await safeCreate(doc, dedupeFilter);
}


/** تیکت پشتیبانی جدید یا پاسخ کاربر روی تیکت — نیاز به رسیدگی ادمین */
export async function notifyNewTicket(ticket, { reply = false, body = "" } = {}) {
  if (!isFeatureEnabled("tickets") || !ticket?._id) return;
  const subject = String(ticket.subject || "").slice(0, 80);
  const message = reply
    ? `پاسخ جدید روی تیکت «${subject}»`
    : `تیکت پشتیبانی جدید: «${subject}»`;
  const link = `/p-admin/support/tickets/${ticket._id}`;
  await safeCreate({
    type: "new_ticket",
    message,
    ticket: ticket._id,
    actor: ticket.user?._id || ticket.user || null,
    link,
  });
  await emailAdmin({
    title: message,
    emoji: "💬",
    text: body,
    rows: [
      { label: "نام", value: ticket.guest?.name },
      { label: "تلفن", value: ticket.guest?.phone },
    ],
    path: link,
  });
}

/**
 * نظر یا پاسخِ جدیدِ کاربر — در صف بازبینی ادمین.
 *
 * صفحه‌ی اختصاصیِ «یک نظر» وجود ندارد، پس لینک به تبِ نظراتِ مرکز پشتیبانی
 * می‌رود؛ همان تبی که با mount شدنش اعلان‌های این نوع خوانده‌شده می‌شوند.
 */
export async function notifyNewComment(comment, { productName = "", reply = false } = {}) {
  if (!isFeatureEnabled("reviews") || !comment?._id) return;
  const target = String(productName || "").trim().slice(0, 60);
  const on = target ? ` برای «${target}»` : "";
  const message = reply
    ? `پاسخ جدید روی یک نظر${on} ثبت شد و در انتظار بازبینی است`
    : `نظر جدید${on} ثبت شد و در انتظار بازبینی است`;
  const link = "/p-admin/support?tab=comments";
  await safeCreate(
    {
      // شناسه‌ی نظر، شناسه‌ی اعلان هم هست — همان الگوی notifyNewPayment:
      // ایندکس یکتای _id بدون migration، دو اعلان برای یک نظر را ناممکن می‌کند.
      _id: comment._id,
      type: "new_comment",
      message,
      actor: comment.user || null,
      link,
    },
    { _id: comment._id },
  );
  await emailAdmin({ title: message, emoji: "⭐", text: comment.text || "", path: link });
}

/* ─────────────────────────  علامت‌گذاری خوانده‌شده  ───────────────────────── */

/**
 * ساختِ کوئریِ mongo برای علامت‌گذاری خوانده‌شده — تابعِ خالص و تست‌پذیر.
 * برمی‌گرداند { query, allowed }. اگر filter هیچ scope و نه all داشته باشد،
 * allowed=false تا از پاک‌کردنِ ناخواسته‌ی همه‌ی اعلان‌ها جلوگیری شود.
 */
export function buildReadQuery(filter = {}) {
  const query = { isRead: false };

  if (filter.order) query.order = filter.order;
  if (filter.ticket) query.ticket = filter.ticket;
  if (filter.type) {
    const types = Array.isArray(filter.type) ? filter.type : [filter.type];
    query.type = { $in: types.filter((t) => NOTIFICATION_TYPES.includes(t)) };
  }
  if (Array.isArray(filter.ids) && filter.ids.length) query._id = { $in: filter.ids };

  const hasScope = Object.keys(query).length > 1;
  // اجازه فقط با scope مشخص یا all صریح؛ در غیر این‌صورت هیچ چیزی آپدیت نمی‌شود
  return { query, allowed: hasScope || filter.all === true };
}

/**
 * علامت‌گذاری متمرکز اعلان‌ها به‌عنوان خوانده‌شده.
 * فیلتر بر اساس یکی از: entity ref (order/ticket)، type، ids، یا all.
 * فقط اعلان‌های خوانده‌نشده آپدیت می‌شوند و شمارشِ به‌روز برمی‌گردد.
 */
export async function markNotificationsRead(filter = {}) {
  const { query, allowed } = buildReadQuery(filter);
  if (!allowed) return getNotificationCounts();

  await Notification.updateMany(query, {
    $set: { isRead: true, readAt: new Date() },
  });

  return getNotificationCounts();
}

/* ─────────────────────────  واکشی اعلان  ───────────────────────── */

/**
 * شمارش خوانده‌نشده‌ها بر اساس نوع و بخش — برای بَج‌های سایدبار و زنگوله.
 * هرگز مقدار منفی برنمی‌گرداند (شمارش مستقیم از دیتابیس).
 */
export async function getNotificationCounts() {
  const rows = await Notification.aggregate([
    { $match: { isRead: false } },
    { $group: { _id: "$type", count: { $sum: 1 } } },
  ]);

  const byType = Object.fromEntries(NOTIFICATION_TYPES.map((t) => [t, 0]));
  for (const r of rows) {
    if (r._id in byType) byType[r._id] = r.count;
  }

  const sections = Object.fromEntries(SECTIONS.map((s) => [s, 0]));
  for (const type of NOTIFICATION_TYPES) {
    const section = SECTION_BY_TYPE[type];
    if (section) sections[section] += byType[type];
  }

  const total = Object.values(byType).reduce((s, n) => s + n, 0);

  return { total, byType, sections };
}

/** جدیدترین اعلان‌ها (پیش‌فرض ۲۰ مورد) به‌همراه شمارش‌ها */
export async function getRecentNotifications(limit = 20) {
  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 50);

  const [items, counts] = await Promise.all([
    Notification.find({ type: { $in: NOTIFICATION_TYPES } })
      .sort({ createdAt: -1 })
      .limit(safeLimit)
      .lean(),
    getNotificationCounts(),
  ]);

  return { items, counts };
}
