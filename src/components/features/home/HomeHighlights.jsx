import Link from "next/link";
import { FiAward, FiGrid } from "react-icons/fi";
import { categoryPath } from "@/lib/catalogPath";
import { getStripCategories } from "base/services/homeHighlights.service";

function Icon({ src, fallback: Fallback }) {
  return src ? (
    // Uploaded category and benefit artwork may use an external media host.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} width="48" height="48" loading="lazy" alt="" className="size-full object-contain" />
  ) : <Fallback size={26} aria-hidden="true" />;
}

export default async function HomeHighlights({ settings }) {
  const categories = settings.showCategories ? await getStripCategories() : [];
  return <>
    {settings.cards.length > 0 && <section dir="rtl" aria-label="مزیت‌های فروشگاه" className="mx-auto grid max-w-7xl gap-3 px-4 py-6 sm:grid-cols-2 lg:grid-cols-[repeat(auto-fit,minmax(15rem,1fr))]">
      {settings.cards.map((card, index) => <article key={index} className="flex items-start gap-4 rounded-2xl border border-[var(--shop-line)] bg-gradient-to-bl from-[var(--color-primary-soft)] to-white p-5 shadow-sm">
        <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-white p-2 text-[var(--shop-accent)]"><Icon src={card.icon} fallback={FiAward} /></span>
        <div className="min-w-0 break-words"><h2 className="font-bold">{card.title}</h2><p className="mt-1 text-sm leading-7">{card.subtitle}</p></div>
      </article>)}
    </section>}
    {categories.length > 0 && <nav dir="rtl" aria-label="دسته‌بندی‌های فروشگاه" className="flex w-full gap-2 overflow-x-auto border-y border-[var(--shop-line)] bg-white px-4 py-3">
      {categories.map(category => <Link key={category._id} href={categoryPath(category)} prefetch={false} className="group flex min-w-24 flex-1 flex-col items-center gap-2 rounded-xl px-2 py-2 text-center focus-visible:outline-2 hover:bg-[var(--color-primary-soft)]">
        <span className="grid size-14 place-items-center rounded-full bg-[var(--color-primary-soft)] p-3 text-[var(--shop-accent)]"><Icon src={category.icon} fallback={FiGrid} /></span>
        <span className="text-sm font-bold">{category.title}</span>
      </Link>)}
    </nav>}
  </>;
}
