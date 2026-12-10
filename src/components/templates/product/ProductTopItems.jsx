import Link from "next/link";
import ArticleBlockRenderer from "@/components/features/articles/ArticleBlockRenderer";
import { topItemIsActive } from "@/lib/productTopItems";
import { TOP_ITEMS_ROW, TopItemContent, topItemClass } from "./ProductTopItemView";
import TopItemModal from "./TopItemModal";

/**
 * «آیتم‌های بالای صفحه»ی محصول، زیرِ نام (جای توضیحِ کوتاه). کامپوننتِ سروری است:
 * محتوای هر مودال با همان رندرکننده‌ی عمومیِ مقاله/مینی‌مقاله ساخته می‌شود و به‌عنوانِ
 * children به جزیره‌ی کلاینتیِ TopItemModal می‌رود.
 */
export default function ProductTopItems({ items = [], entities = {} }) {
  if (!items.length) return null;

  return (
    <div className={`${TOP_ITEMS_ROW} mt-1`} data-product-top-items="">
      {items.map((item) => {
        const active = topItemIsActive(item);
        const className = topItemClass(item, active);
        const content = <TopItemContent item={item} active={active} />;

        if (active && item.action === "link") {
          const internal = item.url.startsWith("/") || item.url.startsWith("#");
          if (internal && !item.newTab) {
            return <Link key={item.id} href={item.url} className={className}>{content}</Link>;
          }
          return (
            <a
              key={item.id}
              href={item.url}
              className={className}
              {...(item.newTab ? { target: "_blank", rel: internal ? "noopener" : "noopener noreferrer" } : {})}
            >
              {content}
            </a>
          );
        }

        if (active && item.action === "modal") {
          return (
            <TopItemModal key={item.id} className={className} title={item.modalTitle || item.title} trigger={content}>
              <ArticleBlockRenderer blocks={item.blocks} entities={entities?.[item.id] || null} />
            </TopItemModal>
          );
        }

        return <div key={item.id} className={className}>{content}</div>;
      })}
    </div>
  );
}
