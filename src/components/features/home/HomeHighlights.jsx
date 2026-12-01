import BenefitCards, { Artwork } from "./BenefitCards";
import Link from "next/link";
import { FiGrid } from "react-icons/fi";
import { categoryPath } from "@/lib/catalogPath";
import { getGallery, getGalleryCategories } from "base/services/homeHighlights.service";
import styles from "./HomeHighlights.module.css";

export default async function HomeHighlights({ settings }) {
  const gallery = await getGallery();
  const categories = gallery.enabled && gallery.items.length ? await getGalleryCategories() : [];
  const byId = new Map(categories.map(category => [category._id, category]));
  return <div dir="rtl">
    <BenefitCards cards={settings.cards.filter(card => card.showOnHome !== false)} />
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
