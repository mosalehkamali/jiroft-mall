"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FiInstagram, FiX } from "react-icons/fi";
import { toast } from "react-toastify";
import useAuthSession from "@/hooks/useAuthSession";
import { normalizeInstagramHandle, INSTAGRAM_HANDLE_ERROR } from "@/lib/instagramHandle";

const dismissKey = (trackingCode) => `instagramPromptDismissed:${trackingCode}`;

/**
 * روی فاکتور نهایی، فقط برای کاربری که هنوز آیدی اینستاگرام ثبت نکرده باز می‌شود.
 * تصمیم فقط با پاسخ سرور گرفته می‌شود (نه کش localStorage در UserProvider)، تا
 * کاربری که آیدی دارد هرگز مودال را نبیند. بستن، برای همین سفارش در همین تب به خاطر می‌ماند.
 */
export default function InstagramHandleModal({ trackingCode }) {
    const { data, mutate } = useAuthSession();
    const [open, setOpen] = useState(false);
    const [value, setValue] = useState("");
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);
    const inputRef = useRef(null);

    const needsHandle = Boolean(data?.user && !data.user.instagram);

    useEffect(() => {
        if (!needsHandle) return;
        let dismissed = false;
        try { dismissed = sessionStorage.getItem(dismissKey(trackingCode)) === "1"; } catch { /* storage unavailable */ }
        // eslint-disable-next-line react-hooks/set-state-in-effect
        if (!dismissed) setOpen(true);
    }, [needsHandle, trackingCode]);

    useEffect(() => {
        if (!open) return;
        inputRef.current?.focus();
        const onKey = (e) => { if (e.key === "Escape") close(); };
        window.addEventListener("keydown", onKey);
        const overflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        return () => {
            window.removeEventListener("keydown", onKey);
            document.body.style.overflow = overflow;
        };
    }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

    function close() {
        if (saving) return;
        try { sessionStorage.setItem(dismissKey(trackingCode), "1"); } catch { /* storage unavailable */ }
        setOpen(false);
    }

    async function submit(e) {
        e.preventDefault();
        if (saving) return;
        const handle = normalizeInstagramHandle(value);
        if (!handle) { setError(INSTAGRAM_HANDLE_ERROR); return; }
        setSaving(true);
        try {
            const res = await fetch("/api/auth/profile", {
                method: "PATCH",
                credentials: "include",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ instagram: handle }),
            });
            const body = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(body.message || "ثبت آیدی انجام نشد");
            setOpen(false);
            toast.success("آیدی اینستاگرام شما ثبت شد");
            mutate();
        } catch (err) {
            setError(err.message);
        } finally {
            setSaving(false);
        }
    }

    if (!open) return null;

    return createPortal(
        <div
            className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/50 p-4"
            onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="instagram-modal-title"
                dir="rtl"
                className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
            >
                <button
                    type="button"
                    onClick={close}
                    aria-label="بستن"
                    disabled={saving}
                    className="absolute left-4 top-4 rounded-full p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                >
                    <FiX size={18} />
                </button>

                <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[var(--color-primary)]/10 text-[var(--color-primary)]">
                    <FiInstagram size={28} />
                </div>
                <h2 id="instagram-modal-title" className="mb-2 text-center text-lg font-bold text-[var(--color-dark)]">
                    پیگیری سفارش در اینستاگرام
                </h2>
                <p className="mb-5 text-center text-sm leading-7 text-gray-600">
                    برای اطلاع از وضعیت سفارش در دایرکت اینستاگرام، آیدی خودتان را وارد کنید.
                </p>

                <form onSubmit={submit} noValidate>
                    <label htmlFor="instagram-handle" className="sr-only">آیدی اینستاگرام</label>
                    <div className={`flex items-center rounded-xl border bg-gray-50 focus-within:bg-white ${error ? "border-red-400" : "border-gray-200 focus-within:border-[var(--color-primary)]"}`} dir="ltr">
                        <span className="pl-3 text-gray-400">@</span>
                        <input
                            ref={inputRef}
                            id="instagram-handle"
                            type="text"
                            inputMode="url"
                            autoComplete="off"
                            autoCapitalize="none"
                            spellCheck={false}
                            maxLength={100}
                            placeholder="your.instagram"
                            value={value}
                            onChange={(e) => { setValue(e.target.value); setError(""); }}
                            aria-invalid={Boolean(error)}
                            aria-describedby={error ? "instagram-handle-error" : undefined}
                            className="h-11 w-full bg-transparent px-2 text-sm outline-none"
                        />
                    </div>
                    {error && <p id="instagram-handle-error" role="alert" className="mt-2 text-xs text-red-600">{error}</p>}

                    <div className="mt-5 flex gap-3">
                        <button
                            type="submit"
                            disabled={saving || !value.trim()}
                            className="h-11 flex-1 rounded-xl bg-[var(--color-primary)] text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
                        >
                            {saving ? "در حال ثبت…" : "ثبت آیدی"}
                        </button>
                        <button
                            type="button"
                            onClick={close}
                            disabled={saving}
                            className="h-11 flex-1 rounded-xl border border-gray-200 text-sm font-semibold text-[var(--color-dark)] transition hover:bg-gray-50"
                        >
                            فعلاً نه
                        </button>
                    </div>
                </form>
            </div>
        </div>,
        document.body
    );
}
