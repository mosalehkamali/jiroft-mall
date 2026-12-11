/**
 * models/Ticket.js
 *
 * تیکت پشتیبانی — جایگزین سیستم قدیمی (Ticket/Department با الگوی request/answer).
 * پیام‌های هر تیکت در کالکشن جداگانه‌ی TicketMessage نگهداری می‌شوند
 * (الگوی گفتگو با رشد نامحدود؛ همان الگویی که Comment جدا از Product است).
 */

import mongoose from "mongoose";
import {
  TICKET_DEPARTMENTS,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
} from "base/utils/ticketMeta";

const TicketSchema = new mongoose.Schema(
  {
    // کاربرِ صاحب تیکت؛ فقط تیکتِ مهمان (سوال از صفحه‌ی محصول بدون حساب) user ندارد
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: function () {
        return !this.guest?.phone;
      },
      index: true,
    },

    // تماسِ کاربرِ بدون حساب — شماره تأییدنشده است، پس هرگز به حسابی وصل نمی‌شود
    guest: {
      type: new mongoose.Schema(
        {
          name: { type: String, required: true, trim: true, maxlength: 100 },
          phone: { type: String, required: true, match: /^09\d{9}$/ },
        },
        { _id: false }
      ),
      default: undefined,
    },

    // مسیرِ صفحه‌ای از سایت که تیکت از آن ثبت شده (مثلاً صفحه‌ی محصول)
    sourceUrl: {
      type: String,
      default: "",
      maxlength: 2000,
    },

    subject: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },

    department: {
      type: String,
      enum: TICKET_DEPARTMENTS,
      required: true,
      index: true,
    },

    priority: {
      type: String,
      enum: TICKET_PRIORITIES,
      default: "medium",
      index: true,
    },

    status: {
      type: String,
      enum: TICKET_STATUSES,
      default: "open",
      index: true,
    },

    // ارجاع اختیاری به سفارش/پرداختِ خودِ کاربر (مالکیت سمت سرور بررسی می‌شود)
    relatedOrder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Order",
      default: null,
    },
    relatedPayment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Payment",
      default: null,
    },

    // ادمینی که تیکت را در دست دارد (با اولین پاسخ تنظیم می‌شود)
    assignedAdmin: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },

    closedBy: {
      type: String,
      enum: ["user", "admin", null],
      default: null,
    },
    closedAt: {
      type: Date,
      default: null,
    },

    // زمان آخرین پیام — برای مرتب‌سازی «آخرین فعالیت» بدون کوئریِ پیام‌ها
    lastMessageAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  { timestamps: true }
);

export default mongoose.models.Ticket || mongoose.model("Ticket", TicketSchema);
