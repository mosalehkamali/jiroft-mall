"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { FiHelpCircle, FiChevronLeft, FiX, FiCheckCircle, FiLoader } from "react-icons/fi";
import { useUser } from "@/components/features/auth/UserContext";
import {
  validateProductQuestion,
  QUESTION_MAX,
  GUEST_NAME_MAX,
} from "@/lib/productQuestion.mjs";
import { normalizePhoneInput } from "@/lib/addressForm.mjs";

/**
 * «سوالی دارید؟» بالای دکمه‌ی خرید → مودال → تیکت پشتیبانی (POST /api/tickets/product-question).
 * کاربر بدون حساب نام و موبایل می‌دهد؛ کاربرِ واردشده فقط سوالش را می‌نویسد.
 * <dialog>ِ بومی: تلهٔ فوکوس، Esc و برگرداندن فوکوس را خود مرورگر انجام می‌دهد.
 */
export default function ProductQuestion({ product }) {
  const { user } = useUser();
  const dialog = useRef(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ fullName: "", phone: "", question: "" });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(null); // { ticketId, guest }
  // نشستِ کش‌شده‌ی کلاینت ممکن است در سرور منقضی شده باشد → سرور guestRequired می‌دهد
  const [forceGuest, setForceGuest] = useState(false);
  const guest = !user || forceGuest;

  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    if (open && !node.open) node.showModal();
    if (!open && node.open) node.close();
    if (!open) return;
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = "hidden";
    return () => { root.style.overflow = previous; };
  }, [open]);

  const close = () => {
    setOpen(false);
    // پس از ثبت موفق، دفعه‌ی بعد فرم خالی باز شود؛ متنِ نیمه‌کاره اما حفظ می‌شود
    if (done) {
      setDone(null);
      setForm((f) => ({ ...f, question: "" }));
    }
  };

  const update = (key) => (event) => {
    const raw = event.target.value;
    setForm((f) => ({ ...f, [key]: key === "phone" ? normalizePhoneInput(raw) : raw }));
    setErrors((e) => ({ ...e, [key]: undefined }));
    setServerError("");
  };

  const submit = async (event) => {
    event.preventDefault();
    if (sending) return;
    const { errors: found } = validateProductQuestion(form, { guest });
    setErrors(found);
    if (Object.keys(found).length) return;

    setSending(true);
    setServerError("");
    try {
      const res = await fetch("/api/tickets/product-question", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: product._id,
          question: form.question,
          sourceUrl: window.location.pathname + window.location.search,
          ...(guest ? { fullName: form.fullName, phone: form.phone } : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setDone({ ticketId: data.ticket?._id, guest });
        return;
      }
      if (data.guestRequired && !guest) setForceGuest(true);
      if (data.fieldErrors) setErrors(data.fieldErrors);
      setServerError(data.message || "ثبت سوال انجام نشد؛ دوباره تلاش کنید");
    } catch {
      setServerError("ارتباط با سرور برقرار نشد؛ دوباره تلاش کنید");
    } finally {
      setSending(false);
    }
  };

  const inputClass = (key) =>
    `w-full rounded-lg border px-3 py-2.5 text-sm outline-none transition-colors focus:border-[var(--color-primary)] ${
      errors[key] ? "border-red-400 bg-red-50/40" : "border-gray-200"
    }`;
  const fieldError = (name) =>
    errors[name] ? <p id={`pq-${name}-error`} className="mt-1 text-xs font-bold text-red-500">{errors[name]}</p> : null;

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="group mb-3 flex w-full items-center gap-3 rounded-lg border border-dashed border-gray-300 bg-gray-50/60 px-4 py-3 text-right transition-colors hover:border-[var(--color-primary)] hover:bg-[var(--color-primary)]/5 focus-visible:outline-2 focus-visible:outline-[var(--color-primary)]"
      >
        <FiHelpCircle className="h-5 w-5 shrink-0 text-[var(--color-primary)]" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold text-gray-800">سوالی درباره‌ی این محصول دارید؟</span>
          <span className="block text-xs text-gray-500">بپرسید؛ کارشناسان ما پاسخ می‌دهند</span>
        </span>
        <FiChevronLeft className="h-4 w-4 shrink-0 text-gray-400 transition-transform group-hover:-translate-x-0.5" aria-hidden />
      </button>

      <dialog
        ref={dialog}
        aria-labelledby="pq-title"
        onClose={close}
        // Esc: بعضی مرورگرها پس از cancel رویدادِ close نمی‌فرستند و قفلِ اسکرول می‌ماند؛
        // پس بستن را خودِ state انجام می‌دهد
        onCancel={(event) => { event.preventDefault(); close(); }}
        onClick={(event) => { if (event.target === event.currentTarget) close(); }}
        className="m-auto w-[min(32rem,calc(100vw-1.5rem))] max-w-none overflow-hidden rounded-[var(--radius)] bg-white p-0 text-[var(--color-text)] shadow-2xl backdrop:bg-black/50"
      >
        <div dir="rtl" className="flex max-h-[min(90vh,calc(100dvh-1.5rem))] flex-col">
          <div className="flex shrink-0 items-center gap-3 border-b border-gray-100 px-4 py-3 sm:px-5">
            <h2 id="pq-title" className="min-w-0 flex-1 truncate text-base font-bold">
              پرسش درباره‌ی {product.name}
            </h2>
            <button
              type="button"
              onClick={close}
              aria-label="بستن"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900 focus-visible:outline-2 focus-visible:outline-[var(--color-primary)]"
            >
              <FiX size={20} />
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5 sm:px-5">
            {done ? (
              <div className="py-4 text-center" role="status">
                <FiCheckCircle className="mx-auto mb-3 h-12 w-12 text-green-500" aria-hidden />
                <p className="mb-2 font-bold text-gray-800">سوال شما ثبت شد</p>
                <p className="text-sm leading-7 text-gray-500">
                  {done.guest
                    ? "کارشناسان ما به‌زودی از طریق شماره‌ی موبایلی که وارد کردید با شما در ارتباط خواهند بود."
                    : "پاسخ کارشناسان در بخش تیکت‌های حساب کاربری شما نمایش داده می‌شود."}
                </p>
                <div className="mt-5 flex justify-center gap-2">
                  {!done.guest && done.ticketId ? (
                    <Link
                      href={`/p-user/tickets/${done.ticketId}`}
                      className="rounded-lg bg-[var(--color-primary)] px-4 py-2 text-sm font-bold text-white"
                    >
                      مشاهده‌ی تیکت
                    </Link>
                  ) : null}
                  <button
                    type="button"
                    onClick={close}
                    className="rounded-lg border border-gray-200 px-4 py-2 text-sm font-bold text-gray-600 hover:bg-gray-50"
                  >
                    بستن
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={submit} noValidate className="space-y-4">
                {guest ? (
                  <>
                    <div>
                      <label htmlFor="pq-fullName" className="mb-1.5 block text-sm font-bold text-gray-700">
                        نام و نام خانوادگی
                      </label>
                      <input
                        id="pq-fullName"
                        type="text"
                        autoComplete="name"
                        maxLength={GUEST_NAME_MAX}
                        value={form.fullName}
                        onChange={update("fullName")}
                        aria-invalid={!!errors.fullName}
                        aria-describedby={errors.fullName ? "pq-fullName-error" : undefined}
                        className={inputClass("fullName")}
                      />
                      {fieldError("fullName")}
                    </div>
                    <div>
                      <label htmlFor="pq-phone" className="mb-1.5 block text-sm font-bold text-gray-700">
                        شماره موبایل
                      </label>
                      <input
                        id="pq-phone"
                        type="tel"
                        inputMode="numeric"
                        autoComplete="tel"
                        dir="ltr"
                        placeholder="09xxxxxxxxx"
                        value={form.phone}
                        onChange={update("phone")}
                        aria-invalid={!!errors.phone}
                        aria-describedby={errors.phone ? "pq-phone-error" : undefined}
                        className={`${inputClass("phone")} text-left`}
                      />
                      {fieldError("phone")}
                    </div>
                  </>
                ) : null}

                <div>
                  <label htmlFor="pq-question" className="mb-1.5 block text-sm font-bold text-gray-700">
                    سوال شما
                  </label>
                  <textarea
                    id="pq-question"
                    rows={5}
                    maxLength={QUESTION_MAX}
                    value={form.question}
                    onChange={update("question")}
                    placeholder="مثلاً درباره‌ی سایز، جنس یا زمان ارسال بپرسید…"
                    aria-invalid={!!errors.question}
                    aria-describedby={errors.question ? "pq-question-error" : undefined}
                    className={`${inputClass("question")} resize-y leading-7`}
                  />
                  {fieldError("question")}
                </div>

                {serverError ? (
                  <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-bold text-red-600">
                    {serverError}
                  </p>
                ) : null}

                <button
                  type="submit"
                  disabled={sending}
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-[var(--color-primary)] text-sm font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
                >
                  {sending ? <FiLoader className="h-5 w-5 animate-spin" aria-hidden /> : null}
                  {sending ? "در حال ارسال…" : "ارسال سوال"}
                </button>
              </form>
            )}
          </div>
        </div>
      </dialog>
    </>
  );
}
