/**
 * src/lib/productQuestion.mjs
 *
 * «سوالی دارید؟» در صفحه‌ی محصول → تیکت پشتیبانی، حتی برای کاربرِ بدون حساب.
 * اعتبارسنجیِ مشترکِ مودال (کلاینت) و روت (سرور) — بدون وابستگی.
 */

import { toEnglishDigits, normalizePhoneInput } from "./addressForm.mjs";

export const QUESTION_MIN = 5;
export const QUESTION_MAX = 2000;
export const GUEST_NAME_MAX = 100;

/**
 * @param {{fullName?, phone?, question?}} input
 * @param {{guest: boolean}} opts  guest=true → نام و موبایل الزامی‌اند
 * @returns {{errors: Record<string,string>, value: {fullName, phone, question}}}
 */
export function validateProductQuestion(input = {}, { guest }) {
  const errors = {};
  const question = String(input.question ?? "").trim();
  const fullName = String(input.fullName ?? "").trim().replace(/\s+/g, " ");
  const phone = toEnglishDigits(normalizePhoneInput(input.phone ?? ""));

  if (guest) {
    if (fullName.length < 2) errors.fullName = "نام و نام خانوادگی را وارد کنید";
    else if (fullName.length > GUEST_NAME_MAX) errors.fullName = "نام وارد‌شده بیش از حد طولانی است";
    if (!phone) errors.phone = "شماره موبایل را وارد کنید";
    else if (!/^09\d{9}$/.test(phone)) errors.phone = "شماره موبایل باید با ۰۹ شروع شود و ۱۱ رقم باشد";
  }
  if (question.length < QUESTION_MIN) errors.question = "سوال خود را بنویسید (حداقل ۵ نویسه)";
  else if (question.length > QUESTION_MAX) errors.question = "متن سوال حداکثر ۲۰۰۰ نویسه است";

  return { errors, value: { fullName, phone, question } };
}

/**
 * لینکِ صفحه‌ای که سوال از آن پرسیده شده — فقط مسیری روی همین سایت.
 * ادمین روی آن کلیک می‌کند، پس آدرسِ بیرونی (فیشینگ) هرگز ذخیره نمی‌شود.
 */
export function sanitizeSourcePath(value) {
  if (typeof value !== "string") return "";
  const path = value.trim();
  return path.length <= 2000 && /^\/(?![/\\])/.test(path) && !/[\s<>"]/.test(path) ? path : "";
}
