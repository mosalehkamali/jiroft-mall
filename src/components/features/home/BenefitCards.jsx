import { FiAward } from "react-icons/fi";
import styles from "./HomeHighlights.module.css";

export function Artwork({ src, fallback: Fallback }) {
  if (!src) return <Fallback aria-hidden="true" size="50%" />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" loading="lazy" width="180" height="180" />;
}

export default function BenefitCards({ cards }) {
  if (!cards.length) return null;
  return (
    <section dir="rtl" className={styles.benefits} aria-label="مزیت‌های فروشگاه">
      {cards.map((card, index) => <article key={index} className={styles.benefit} style={{ "--delay": Math.min(index, 5) * 55 + "ms" }}>
        <div className={styles.icon}><Artwork src={card.icon} fallback={FiAward} /></div>
        <h2>{card.title}</h2><p>{card.subtitle}</p>
      </article>)}
    </section>
  );
}
