import Link from "next/link";
import { FiAward, FiGrid } from "react-icons/fi";
import { categoryPath } from "@/lib/catalogPath";
import { getGallery, getGalleryCategories } from "base/services/homeHighlights.service";
import styles from "./HomeHighlights.module.css";

function Artwork({ src, fallback: Fallback }) {
  if (!src) return <Fallback aria-hidden="true" size="50%" />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" loading="lazy" width="180" height="180" />;
}

export default async function HomeHighlights({ settings }) {
  const gallery = await getGallery();
  const categories = gallery.enabled && gallery.items.length ? await getGalleryCategories() : [];
  const byId = new Map(categories.map(category => [category._id, category]));
  return <div dir="rtl">
    {!!settings.cards.length && <section className={styles.benefits} aria-label="مزیت‌های فروشگاه">
      {settings.cards.map((card, index) => <article key={index} className={styles.benefit} style={{ "--delay": Math.min(index, 5) * 55 + "ms" }}>
        <div className={styles.icon}><Artwork src={card.icon} fallback={FiAward} /></div>
        <h2>{card.title}</h2><p>{card.subtitle}</p>
      </article>)}
    </section>}
    {gallery.enabled && gallery.items.some(item => byId.has(item.categoryId)) && <nav className={styles.gallery} aria-label="دسته‌بندی‌های منتخب">
      {gallery.items.map(({ categoryId, image }) => {
        const category = byId.get(categoryId);
        if (!category) return null;
        return <Link key={categoryId} href={categoryPath(category)} prefetch={false}>
          <div className={styles.photo}><Artwork src={image || category.image || category.icon} fallback={FiGrid} /></div>
          <span>{category.title}</span>
        </Link>;
      })}
    </nav>}
  </div>;
}
