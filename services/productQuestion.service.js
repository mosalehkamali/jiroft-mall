/**
 * services/productQuestion.service.js
 *
 * «سوالی دارید؟» در صفحه‌ی محصول → یک تیکتِ پشتیبانیِ عادی در همان سیستم تیکت.
 *  - کاربرِ واردشده: تیکت به حساب خودش ثبت می‌شود (در داشبوردش هم دیده می‌شود).
 *  - مهمان: تیکت بدون حساب، با نام و موبایلی که وارد کرده (Ticket.guest).
 * در هر دو حالت مسیر صفحه‌ی مبدأ در Ticket.sourceUrl ذخیره می‌شود.
 */

import mongoose from "mongoose";
import Ticket from "base/models/Ticket";
import TicketMessage from "base/models/TicketMessage";
import Product from "base/models/Product";
import User from "base/models/User";
import { validateProductQuestion, sanitizeSourcePath } from "@/lib/productQuestion.mjs";
import { notifyNewTicket } from "base/services/notificationService";

// سقفِ ثبت برای هر شماره/حساب — جلوی اسپمِ فرمِ عمومی را می‌گیرد
export const QUESTION_LIMIT_PER_HOUR = 5;

export class ProductQuestionError extends Error {
  constructor(status, message, extra = {}) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

/**
 * @param {{userId?: string|null, productId, fullName?, phone?, question, sourceUrl?}} input
 * @returns {Promise<{ticketId: string}>}
 * @throws {ProductQuestionError}
 */
export async function createProductQuestionTicket({ userId = null, productId, sourceUrl, ...fields }) {
  // توکنِ معتبرِ کاربری که دیگر وجود ندارد (حذف‌شده) مثل مهمان رفتار می‌کند — همان
  // کاری که /api/auth/session می‌کند — وگرنه تیکت به حسابی ناموجود وصل می‌شد.
  if (userId && !(mongoose.isValidObjectId(userId) && (await User.exists({ _id: userId })))) {
    userId = null;
  }
  const guest = !userId;
  const { errors, value } = validateProductQuestion(fields, { guest });
  if (Object.keys(errors).length) {
    throw new ProductQuestionError(400, Object.values(errors)[0], { fieldErrors: errors, guestRequired: guest });
  }

  const product = mongoose.isValidObjectId(productId)
    ? await Product.findById(productId).select("name").lean()
    : null;
  if (!product) throw new ProductQuestionError(400, "محصول یافت نشد");

  // ponytail: guest.phone ایندکس ندارد؛ کالکشن تیکت کوچک است. اگر بزرگ شد ایندکس {"guest.phone":1, createdAt:-1}
  const owner = guest ? { "guest.phone": value.phone } : { user: userId };
  const recent = await Ticket.countDocuments({
    ...owner,
    createdAt: { $gte: new Date(Date.now() - 60 * 60 * 1000) },
  });
  if (recent >= QUESTION_LIMIT_PER_HOUR) {
    throw new ProductQuestionError(429, "تعداد سوال‌های ثبت‌شده زیاد است؛ لطفاً کمی بعد دوباره تلاش کنید");
  }

  const now = new Date();
  const ticket = await Ticket.create({
    ...(guest ? { guest: { name: value.fullName, phone: value.phone } } : { user: userId }),
    subject: `سوال درباره‌ی ${product.name}`.slice(0, 200),
    department: "consultation",
    priority: "medium",
    status: "open",
    sourceUrl: sanitizeSourcePath(sourceUrl),
    lastMessageAt: now,
  });

  try {
    await TicketMessage.create({
      ticket: ticket._id,
      sender: userId,
      senderRole: "user",
      body: value.question,
    });
  } catch (error) {
    // تیکتِ بی‌پیام در پنل نماند
    await Ticket.deleteOne({ _id: ticket._id });
    throw error;
  }

  // اعلان پنل ادمین (خطایش بلعیده می‌شود)
  await notifyNewTicket(ticket, { body: value.question });

  return { ticketId: String(ticket._id) };
}
