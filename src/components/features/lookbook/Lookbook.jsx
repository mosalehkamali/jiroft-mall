"use client";

import "./lookbook.css";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { FiArrowLeft, FiArrowRight } from "react-icons/fi";
import { lookbookLayout, wrapOffset } from "@/lib/homeLookbook";
import QuickViewModal from "@/components/modules/cart/LazyQuickViewModal";
import LookbookHotspots from "./LookbookHotspots";

const AUTOPLAY_MS = 4500;
const CLOSE_MS = 650; // باید با مجموعِ تأخیرهای بستن در lookbook.css بخواند
const mod = (a, n) => ((a % n) + n) % n;

/**
 * استندِ چرخانِ استایل‌ها. یک زاویه‌ی چرخش (rotation، بر حسبِ اسلاید) با rAF به سمتِ
 * target می‌رود؛ دسکتاپ اسلایدها را روی بیضی می‌چیند و موبایل سه‌تایی در یک ردیف
 * (lookbookLayout). استایل‌ها مستقیم روی DOM نوشته می‌شوند تا هر فریم رندرِ React نباشد.
 *
 * تولتیپ‌ها فقط برای اسلایدِ جلو باز می‌شوند (کلیک روی همان مدل) و با رفتن به اسلایدِ
 * دیگر، کلیک بیرون از استند، Esc یا تغییرِ اندازه بسته می‌شوند؛ تا باز هستند چرخشِ
 * خودکار متوقف است.
 */
export default function Lookbook({ slides = [], rate }) {
  const n = slides.length;
  const wrapRef = useRef(null);
  const stageRef = useRef(null);
  const itemRefs = useRef([]);
  const rotation = useRef(0);
  const target = useRef(0);
  const frame = useRef(0);
  const width = useRef(0);
  const swipe = useRef(null);

  const [mobile, setMobile] = useState(false);
  const [index, setIndex] = useState(0);
  const [tips, setTips] = useState(null); // { index, rect, visible }
  const [hover, setHover] = useState(false);
  const [quickView, setQuickView] = useState(null);
  const [tick, setTick] = useState(0); // هر حرکتِ دستی، تایمرِ خودکار را از نو می‌شمارد
  const mobileRef = useRef(false);

  const draw = () => {
    const W = width.current;
    itemRefs.current.forEach((el, i) => {
      if (!el) return;
      const offset = wrapOffset(i, rotation.current, n);
      const L = lookbookLayout(offset, n, mobileRef.current);
      el.style.transform = `translateX(-50%) translate(${(L.x * W).toFixed(1)}px, ${L.y}px) scale(${L.scale})`;
      el.style.zIndex = L.z;
      el.style.opacity = L.opacity;
      el.style.filter = L.blur > 0.1 ? `blur(${L.blur}px) brightness(${L.brightness})` : "none";
      el.style.pointerEvents = L.opacity > 0.2 ? "" : "none";
      el.classList.toggle("is-front", Math.abs(offset) < 0.02);
    });
  };

  const animate = () => {
    cancelAnimationFrame(frame.current);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const step = () => {
      const diff = target.current - rotation.current;
      if (reduce || Math.abs(diff) < 0.002) {
        rotation.current = target.current;
        draw();
        return;
      }
      rotation.current += diff * 0.09;
      draw();
      frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  };

  const moveBy = (steps) => {
    if (!steps) return;
    target.current = Math.round(target.current) + steps;
    setIndex(mod(target.current, n));
    animate();
  };

  const closeTips = () => {
    setTips((t) => (t && t.visible ? { ...t, visible: false } : t));
  };

  // حرکت: اگر تولتیپ باز است، اول بسته می‌شود و بعد استند می‌چرخد
  const navigate = (steps) => {
    setTick((t) => t + 1);
    if (tips) {
      closeTips();
      setTimeout(() => moveBy(steps), tips.visible ? CLOSE_MS * 0.6 : 0);
    } else moveBy(steps);
  };

  const goTo = (i) => {
    let steps = mod(i - index, n);
    if (steps > n / 2) steps -= n;
    navigate(steps);
  };

  const openTips = (i) => {
    const img = itemRefs.current[i]?.querySelector("img");
    const stage = stageRef.current;
    if (!img || !stage || !slides[i].hotspots.length) return;
    const r = img.getBoundingClientRect();
    const s = stage.getBoundingClientRect();
    setTips({
      index: i,
      rect: { left: r.left - s.left, top: r.top - s.top, width: r.width, height: r.height },
      stage: { width: s.width, height: s.height },
      visible: false,
    });
    // دو فریم: اول با حالتِ بسته رندر می‌شود تا ترنزیشنِ باز شدن اجرا شود
    requestAnimationFrame(() => requestAnimationFrame(() => setTips((t) => (t?.index === i ? { ...t, visible: true } : t))));
  };

  const onItemClick = (i) => {
    if (swipe.current?.moved) return;
    if (i !== index) return goTo(i);
    if (tips?.visible) closeTips();
    else openTips(i);
  };

  // پس از انیمیشنِ بسته شدن، لایه‌ی تولتیپ برداشته می‌شود
  useEffect(() => {
    if (!tips || tips.visible) return;
    const t = setTimeout(() => setTips((cur) => (cur && !cur.visible ? null : cur)), CLOSE_MS);
    return () => clearTimeout(t);
  }, [tips]);

  // اندازه و حالتِ موبایل
  useLayoutEffect(() => {
    if (!stageRef.current) return; // بدونِ اسلاید استندی رندر نمی‌شود (return null پایین)
    const media = window.matchMedia("(max-width: 767px)");
    const sync = () => setMobile(media.matches);
    sync();
    media.addEventListener("change", sync);
    const ro = new ResizeObserver(([entry]) => {
      width.current = entry.contentRect.width;
      setTips(null); // جای تولتیپ‌ها با اندازه‌ی قبلی حساب شده بود
      draw();
    });
    ro.observe(stageRef.current);
    return () => { media.removeEventListener("change", sync); ro.disconnect(); cancelAnimationFrame(frame.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useLayoutEffect(() => {
    if (!stageRef.current) return;
    mobileRef.current = mobile;
    width.current = stageRef.current.clientWidth;
    draw();
    // تا اولین چیدمان، صحنه پنهان است (سرور عرض و حالتِ موبایل را نمی‌داند)
    stageRef.current.classList.add("is-ready");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mobile]);

  // بستن با کلیک بیرون از استند (کارت‌ها داخلِ همان استند رندر می‌شوند) و Esc
  useEffect(() => {
    if (!tips?.visible || quickView) return;
    const onDown = (e) => { if (!wrapRef.current?.contains(e.target)) closeTips(); };
    const onKey = (e) => { if (e.key === "Escape") closeTips(); };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("pointerdown", onDown); document.removeEventListener("keydown", onKey); };
  }, [tips?.visible, quickView]);

  // چرخشِ خودکار — متوقف وقتی تولتیپ یا پیش‌نمایش باز است یا نشانگر روی استند است
  const paused = Boolean(tips) || Boolean(quickView) || hover;
  useEffect(() => {
    if (n < 2 || paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => { if (!document.hidden) moveBy(1); }, AUTOPLAY_MS);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paused, tick, n]);

  if (!n) return null;

  return (
    <section className="lb-section" aria-label="استایل‌ها">
      <div
        ref={wrapRef}
        className="lb-wrap"
        onPointerEnter={(e) => { if (e.pointerType === "mouse") setHover(true); }}
        onPointerLeave={() => setHover(false)}
      >
        <div
          ref={stageRef}
          className="lb-stage"
          onPointerDown={(e) => { swipe.current = { x: e.clientX, y: e.clientY, moved: false }; }}
          onPointerMove={(e) => {
            const s = swipe.current;
            if (s && !s.moved && Math.abs(e.clientX - s.x) > 10 && Math.abs(e.clientX - s.x) > Math.abs(e.clientY - s.y)) s.moved = true;
          }}
          onPointerUp={(e) => {
            const s = swipe.current;
            if (s?.moved && Math.abs(e.clientX - s.x) > 40) navigate(e.clientX < s.x ? 1 : -1);
            // کلیکی که پس از کشیدن می‌آید نباید اسلاید را باز کند
            setTimeout(() => { swipe.current = null; }, 0);
          }}
        >
          <div className="lb-podium" aria-hidden="true"><span className="lb-podium-rim" /><span className="lb-podium-top" /></div>

          {slides.map((slide, i) => (
            <div
              key={slide.image + i}
              ref={(el) => { itemRefs.current[i] = el; }}
              className="lb-item"
              role="button"
              tabIndex={i === index ? 0 : -1}
              aria-label={i === index ? (slide.hotspots.length ? "نمایش محصولاتِ این استایل" : `استایل ${i + 1}`) : `رفتن به استایل ${i + 1}`}
              onClick={() => onItemClick(i)}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onItemClick(i); } }}
            >
              <span className="lb-floor-shadow" aria-hidden="true" />
              <span className="lb-figure">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={slide.image} alt="" draggable={false} decoding="async" loading={i < 3 || i > n - 3 ? "eager" : "lazy"} />
              </span>
            </div>
          ))}

          {tips && (
            <LookbookHotspots
              hotspots={slides[tips.index].hotspots}
              rect={tips.rect}
              visible={tips.visible}
              stage={tips.stage}
              mobile={mobile}
              rate={rate}
              onBuy={setQuickView}
            />
          )}
        </div>

        {n > 1 && (
          <div className="lb-controls">
            {/* راست‌به‌چپ: قبلی سمتِ راست (→)، بعدی سمتِ چپ (←) — همان ترتیبِ نقطه‌ها و جهتِ کشیدن */}
            <button type="button" className="lb-arrow" aria-label="استایل قبلی" onClick={() => navigate(-1)}><FiArrowRight /></button>
            <div className="lb-dots">
              {slides.map((_, i) => (
                <button key={i} type="button" aria-label={`استایل ${i + 1}`} aria-current={i === index} className={i === index ? "is-active" : ""} onClick={() => goTo(i)} />
              ))}
            </div>
            <button type="button" className="lb-arrow" aria-label="استایل بعدی" onClick={() => navigate(1)}><FiArrowLeft /></button>
          </div>
        )}
      </div>

      <QuickViewModal product={quickView} rate={rate} isOpen={Boolean(quickView)} onClose={() => setQuickView(null)} />
    </section>
  );
}
