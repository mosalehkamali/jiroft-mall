"use client";

import { Fragment } from "react";
import Link from "next/link";
import { FiHeart, FiShoppingCart, FiTag } from "react-icons/fi";
import storeConfig from "base/store.config";
import useWishlist from "@/hooks/useWishlist";
import { preloadQuickView } from "@/components/modules/cart/LazyQuickViewModal";

const DIR = { "up-right": [1, -1], "up-left": [-1, -1], "down-right": [1, 1], "down-left": [-1, 1] };
// اندازه‌ی کارت ثابت است (lookbook.css) تا وسطِ لبه‌ی متصل به خط از پیش معلوم باشد
const SIZE = { desktop: { w: 300, h: 76, line: 46 }, mobile: { w: 252, h: 62, line: 26 } };
const EDGE = 8;

/**
 * خط‌ها و کارت‌های تولتیپِ اسلایدِ جلو. هر تولتیپ: نقطه روی لباس → یک خطِ شیشه‌ای در جهتِ dir →
 * کارتی که وسطِ لبه‌ی کناری‌اش دقیقاً سرِ خط است. کارتی که از صحنه بیرون بزند به داخل رانده می‌شود
 * و خط به همان لبه‌ی جدید می‌رود، پس پیوستگیِ خط و کارت هیچ‌وقت نمی‌شکند.
 * باز/بسته شدن فقط CSS است (data-open)؛ ترتیبِ نقطه → خط → کارت و برعکسش در lookbook.css.
 */
export default function LookbookHotspots({ hotspots, rect, visible, stage, mobile, rate, onBuy }) {
  const { w, h, line } = SIZE[mobile ? "mobile" : "desktop"];
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

  const items = hotspots.map((spot) => {
    const [dx, dy] = DIR[spot.dir] || DIR["up-right"];
    const px = rect.left + (spot.x / 100) * rect.width;
    const py = rect.top + (spot.y / 100) * rect.height;
    const ex = px + dx * line;
    const ey = py + dy * line * 0.7;
    const left = clamp(dx > 0 ? ex : ex - w, EDGE, Math.max(EDGE, stage.width - w - EDGE));
    const top = clamp(ey - h / 2, EDGE, Math.max(EDGE, stage.height - h - EDGE));
    return { spot, px, py, left, top, cx: dx > 0 ? left : left + w, cy: top + h / 2, side: dx > 0 ? "l" : "r" };
  });

  return (
    <div className="lb-tips" data-open={visible} onClick={(e) => e.stopPropagation()}>
      <svg className="lb-lines" width={stage.width} height={stage.height} aria-hidden="true">
        {items.map((it, i) => (
          <g key={i} style={{ "--i": i }}>
            <line className="lb-line-base" x1={it.px} y1={it.py} x2={it.cx} y2={it.cy} pathLength="1" />
            <line className="lb-line-glass" x1={it.px} y1={it.py} x2={it.cx} y2={it.cy} pathLength="1" />
          </g>
        ))}
      </svg>
      {items.map((it, i) => {
        const style = { left: it.left, top: it.top, width: w, height: h, "--i": i };
        return (
          <Fragment key={i}>
            <span className="lb-dot" style={{ left: it.px, top: it.py, "--i": i }} aria-hidden="true" />
            {/* سایه جدا از کارت است: clip-pathِ کارت box-shadow را می‌بُرد و filter روی والد backdrop را خراب می‌کند */}
            <span className="lb-card-shadow" style={style} aria-hidden="true" />
            <LookbookCard product={it.spot.product} rate={rate} onBuy={onBuy} visible={visible} style={style} side={it.side} />
          </Fragment>
        );
      })}
    </div>
  );
}

function LookbookCard({ product, rate, onBuy, visible, style, side }) {
  const { isWishlisted, toggle, isLoading } = useWishlist(product);
  const currency = storeConfig.commerce.currency.label;
  const base = product.basePriceToman ?? Math.floor(Math.round(Number(product.basePrice) * (rate || 1)) / 1000) * 1000;
  const final = product.finalPriceToman ?? base;
  const hasDiscount = final < base;

  return (
    <div className="lb-card" data-side={side} style={style} inert={!visible}>
      <div className="lb-card-info">
        <Link href={`/products/${product.slug}`} className="lb-card-name" title={product.name}>{product.name}</Link>
        {/* هر عدد آیتمِ جدای flex است تا bidi ترتیبِ ارقام را به هم نریزد */}
        <p className="lb-card-price">
          <span className="lb-card-final">{final.toLocaleString("fa-IR")}</span>
          <span className="lb-card-cur">{currency}</span>
          <span className="lb-card-sep" aria-hidden="true" />
          {hasDiscount
            ? <s className="lb-card-old">{base.toLocaleString("fa-IR")}</s>
            : <FiTag className="lb-card-tag" aria-hidden="true" />}
        </p>
      </div>
      <div className="lb-card-actions">
        <button type="button" className="lb-card-btn" aria-label="خرید" title="خرید" onPointerEnter={preloadQuickView} onFocus={preloadQuickView} onClick={() => onBuy(product)}>
          <FiShoppingCart aria-hidden="true" />
        </button>
        <span className="lb-card-sep" aria-hidden="true" />
        <button
          type="button"
          className={`lb-card-btn lb-card-wish${isWishlisted ? " is-on" : ""}`}
          aria-label={isWishlisted ? "حذف از علاقه‌مندی‌ها" : "افزودن به علاقه‌مندی‌ها"}
          aria-pressed={isWishlisted}
          disabled={isLoading}
          onClick={toggle}
        >
          <FiHeart fill={isWishlisted ? "currentColor" : "none"} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
