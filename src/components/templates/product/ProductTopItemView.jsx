import { FiChevronLeft, FiExternalLink } from "react-icons/fi";

/**
 * ظاهرِ یک «آیتمِ بالای صفحه» — بدونِ state، تا صفحه‌ی محصول (سرور) و پیش‌نمایشِ
 * زنده‌ی فرمِ ادمین (کلاینت) دقیقاً یک چیز را نشان دهند.
 *
 * topItemClass کلاسِ خودِ عنصرِ کلیک‌پذیر است (<a>، <button> یا <div>) و
 * TopItemContent محتوای داخلش؛ این‌طوری لینک/دکمه/مودال لایه‌ی اضافه‌ای نمی‌سازند.
 */
const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)]";

export function topItemClass(item, active) {
  if (item.display === "card") {
    return `flex min-w-0 grow basis-full sm:basis-[calc(50%-0.375rem)] items-center gap-3 rounded-[var(--radius)] border border-gray-200 bg-white p-3 text-right transition-colors ${active ? `cursor-pointer hover:border-[var(--color-primary)] ${FOCUS}` : ""}`;
  }
  if (item.display === "button") {
    return `inline-flex max-w-full items-center gap-2 rounded-[var(--radius)] border border-[var(--color-primary)] px-4 py-2 text-sm font-bold text-[var(--color-primary)] transition-colors ${active ? `cursor-pointer hover:bg-[var(--color-primary)] hover:text-white ${FOCUS}` : ""}`;
  }
  return `basis-full text-right text-sm leading-7 text-gray-600 sm:text-base sm:leading-8 ${active ? `cursor-pointer underline decoration-[var(--color-primary)] decoration-1 underline-offset-4 hover:text-[var(--color-primary)] ${FOCUS}` : ""}`;
}

export function TopItemContent({ item, active }) {
  const external = active && item.action === "link" && item.newTab;
  if (item.display === "card") {
    return (
      <>
        {item.image ? (
          // eslint-disable-next-line @next/next/no-img-element -- کوچک و اختیاری؛ همان روشِ لوگوی برند در هدرِ محصول
          <img src={item.image} alt="" width={48} height={48} loading="lazy" className="h-12 w-12 shrink-0 object-contain" />
        ) : null}
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold leading-6 text-gray-900">{item.title}</span>
          {item.text ? <span className="mt-0.5 block text-xs leading-5 text-gray-500">{item.text}</span> : null}
        </span>
        {active ? (external ? <FiExternalLink aria-hidden="true" className="shrink-0 text-gray-400" /> : <FiChevronLeft aria-hidden="true" className="shrink-0 text-gray-400" />) : null}
      </>
    );
  }
  return (
    <>
      <span className="min-w-0 break-words">{item.title}</span>
      {external ? <FiExternalLink aria-hidden="true" className="shrink-0 text-[0.85em]" /> : null}
    </>
  );
}

export const TOP_ITEMS_ROW = "flex flex-wrap items-center gap-3";
