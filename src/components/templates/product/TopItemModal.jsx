"use client";

import { useEffect, useRef, useState } from "react";
import { FiX } from "react-icons/fi";
import { PREVIEW_FRAMES } from "@/lib/previewFrames";

/**
 * مودالِ یک «آیتمِ بالای صفحه». <dialog>ِ بومیِ مرورگر: تلهٔ فوکوس، Esc و
 * برگرداندنِ فوکوس به دکمه را خودِ مرورگر انجام می‌دهد.
 *
 * محتوا (بلوک‌ها، رندرشده روی سرور) فقط وقتی مودال باز است mount می‌شود، تا
 * اسلایدرها و بلوک‌هایی که عرض را اندازه می‌گیرند در یک ظرفِ display:none اندازه
 * نگیرند. کلیک روی پس‌زمینه، Esc و دکمه‌ی بستن هر سه می‌بندند.
 */
export default function TopItemModal({ className, title, trigger, children }) {
  const dialog = useRef(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    if (open && !node.open) node.showModal();
    if (!open && node.open) node.close();
    if (!open) return;
    // صفحه‌ی پشتِ مودال اسکرول نشود
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = "hidden";
    return () => { root.style.overflow = previous; };
  }, [open]);

  return (
    <>
      <button type="button" className={className} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {trigger}
      </button>
      <dialog
        ref={dialog}
        aria-label={title}
        onClose={() => setOpen(false)}
        // فقط کلیک روی خودِ <dialog> (یعنی پس‌زمینه) — نه روی محتوای داخلش
        onClick={(event) => { if (event.target === event.currentTarget) setOpen(false); }}
        className="m-auto w-[min(56rem,calc(100vw-1.5rem))] max-w-none overflow-hidden rounded-[var(--radius)] bg-white p-0 text-[var(--color-text)] shadow-2xl backdrop:bg-black/50"
      >
        <div className="flex max-h-[min(85vh,calc(100dvh-1.5rem))] flex-col">
          <div className="flex shrink-0 items-center gap-3 border-b border-gray-100 px-4 py-3 sm:px-6">
            <h2 className="min-w-0 flex-1 truncate text-base font-bold sm:text-lg">{title}</h2>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="بستن"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900 focus-visible:outline-2 focus-visible:outline-[var(--color-primary)]"
            >
              <FiX size={20} />
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            <div className={PREVIEW_FRAMES.productModal.column}>{open ? children : null}</div>
          </div>
        </div>
      </dialog>
    </>
  );
}
