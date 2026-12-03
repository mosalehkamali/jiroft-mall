"use client";

import { useEffect, useRef, useState } from "react";
import { FiArrowDown, FiArrowUp, FiPackage, FiSave, FiSearch, FiTrash2 } from "react-icons/fi";
import ImageUpload from "@/components/admin/ImageUpload";
import { showToast } from "@/lib/toast";
import { HOTSPOT_DIRS } from "@/lib/homeLookbook";

// جهتِ خط از نقطه: [dx, dy] — همان جهتی که کارت در سایت باز می‌شود
const DIR_VECTOR = { "up-right": [1, -1], "up-left": [-1, -1], "down-right": [1, 1], "down-left": [-1, 1] };
const DIR_ARROW = { "up-right": "↗", "up-left": "↖", "down-right": "↘", "down-left": "↙" };

/**
 * ویرایشگرِ استندِ استایل‌ها. روی تصویر کلیک کن تا نقطه‌ی تولتیپ ساخته شود؛ نقطه‌ها
 * کشیدنی‌اند. هر نقطه یک جهت و یک محصول دارد. تولتیپِ بی‌محصول ذخیره نمی‌شود.
 */
export default function LookbookEditor({ initialSlides, canEdit, onSave }) {
  const [slides, setSlides] = useState(initialSlides);
  const [selected, setSelected] = useState(null); // "slideIndex:hotspotIndex"
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [uploadKey, setUploadKey] = useState(0);

  const update = (fn) => { setSlides((cur) => fn(structuredClone(cur))); setDirty(true); };

  const save = async () => {
    setSaving(true);
    try {
      const next = await onSave(slides);
      setSlides(next);
      setDirty(false);
      showToast.success("ذخیره شد");
    } catch (err) {
      showToast.error(err.message || "ذخیره ناموفق بود");
    } finally {
      setSaving(false);
    }
  };

  const missing = slides.reduce((n, s) => n + s.hotspots.filter((h) => !h.product).length, 0);

  return (
    <div className="space-y-5 max-w-6xl">
      {slides.length === 0 && (
        <div className="bg-white rounded-2xl border-2 border-dashed border-gray-200 py-14 text-center text-sm font-bold text-gray-400">
          هنوز استایلی اضافه نشده — تصویرِ PNG با پس‌زمینه‌ی شفاف آپلود کنید
        </div>
      )}

      {slides.map((slide, si) => (
        <div key={slide.image + si} className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-gray-100">
            <span className="text-sm font-bold text-gray-800">استایل {si + 1}</span>
            {canEdit && (
              <div className="flex items-center gap-1">
                <IconBtn label="بالا" disabled={si === 0} onClick={() => update((s) => { [s[si - 1], s[si]] = [s[si], s[si - 1]]; return s; })}><FiArrowUp /></IconBtn>
                <IconBtn label="پایین" disabled={si === slides.length - 1} onClick={() => update((s) => { [s[si + 1], s[si]] = [s[si], s[si + 1]]; return s; })}><FiArrowDown /></IconBtn>
                <IconBtn label="حذف استایل" danger onClick={() => { if (confirm("این استایل حذف شود؟")) update((s) => { s.splice(si, 1); return s; }); }}><FiTrash2 /></IconBtn>
              </div>
            )}
          </div>

          <div className="grid md:grid-cols-[auto_1fr] gap-5 p-4">
            <HotspotCanvas
              slide={slide}
              si={si}
              selected={selected}
              canEdit={canEdit}
              onSelect={setSelected}
              onAdd={(x, y) => {
                update((s) => { s[si].hotspots.push({ x, y, dir: x > 50 ? "up-right" : "up-left", product: null }); return s; });
                setSelected(`${si}:${slide.hotspots.length}`);
              }}
              onMove={(hi, x, y) => update((s) => { Object.assign(s[si].hotspots[hi], { x, y }); return s; })}
            />

            <div className="space-y-2 min-w-0">
              {slide.hotspots.length === 0 && (
                <p className="text-xs font-bold text-gray-400 py-4">
                  {canEdit ? "روی لباسِ مدل کلیک کنید تا تولتیپ اضافه شود." : "تولتیپی ندارد."}
                </p>
              )}
              {slide.hotspots.map((h, hi) => {
                const key = `${si}:${hi}`;
                return (
                  <div
                    key={hi}
                    onClick={() => setSelected(key)}
                    className={`rounded-xl border-2 p-2.5 flex flex-wrap items-center gap-2 transition-colors ${selected === key ? "border-[var(--color-primary)]" : "border-gray-100"}`}
                  >
                    <span className="w-6 h-6 rounded-full bg-gray-900 text-white text-[11px] font-bold flex items-center justify-center">{hi + 1}</span>
                    <div className="flex gap-1" role="group" aria-label="جهت کارت">
                      {HOTSPOT_DIRS.map((dir) => (
                        <button
                          key={dir}
                          type="button"
                          disabled={!canEdit}
                          title={dir}
                          onClick={() => update((s) => { s[si].hotspots[hi].dir = dir; return s; })}
                          className={`w-8 h-8 rounded-lg text-base font-bold border ${h.dir === dir ? "bg-gray-900 text-white border-gray-900" : "bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100"}`}
                        >
                          {DIR_ARROW[dir]}
                        </button>
                      ))}
                    </div>
                    <div className="flex-1 min-w-[220px]">
                      <ProductPicker
                        value={h.product}
                        disabled={!canEdit}
                        onChange={(product) => update((s) => { s[si].hotspots[hi].product = product; return s; })}
                      />
                    </div>
                    {canEdit && (
                      <IconBtn label="حذف تولتیپ" danger onClick={(e) => { e.stopPropagation(); setSelected(null); update((s) => { s[si].hotspots.splice(hi, 1); return s; }); }}><FiTrash2 /></IconBtn>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ))}

      {canEdit && (
        <div className="flex flex-wrap items-center gap-3 bg-white rounded-2xl border border-gray-200 p-4 sticky bottom-3 shadow-lg">
          <ImageUpload
            key={uploadKey}
            compact
            folder="lookbook"
            accept="image/png,image/webp"
            onChange={(url) => {
              if (!url) return;
              update((s) => [...s, { image: url, hotspots: [] }]);
              setUploadKey((k) => k + 1);
            }}
          />
          <span className="text-[11px] font-bold text-gray-400">PNG/WebP با پس‌زمینه‌ی شفاف، مدل تمام‌قد</span>
          <div className="flex-1" />
          {missing > 0 && <span className="text-[11px] font-bold text-red-500">{missing} تولتیپ بدون محصول ذخیره نمی‌شود</span>}
          <button
            type="button"
            onClick={save}
            disabled={saving || !dirty}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-[var(--color-primary)] disabled:opacity-50"
          >
            <FiSave /> {saving ? "در حال ذخیره…" : dirty ? "ذخیره تغییرات" : "ذخیره شده"}
          </button>
        </div>
      )}
    </div>
  );
}

function HotspotCanvas({ slide, si, selected, canEdit, onSelect, onAdd, onMove }) {
  const box = useRef(null);
  const drag = useRef(null);

  const point = (e) => {
    const r = box.current.getBoundingClientRect();
    const clamp = (n) => Math.round(Math.min(100, Math.max(0, n)) * 100) / 100;
    return [clamp(((e.clientX - r.left) / r.width) * 100), clamp(((e.clientY - r.top) / r.height) * 100)];
  };

  return (
    <div
      ref={box}
      className={`relative inline-block self-start bg-[repeating-conic-gradient(#f3f4f6_0_25%,#fff_0_50%)] bg-[length:16px_16px] rounded-xl ${canEdit ? "cursor-crosshair" : ""}`}
      onClick={(e) => { if (canEdit && e.target === e.currentTarget.querySelector("img")) onAdd(...point(e)); }}
      onPointerMove={(e) => { if (drag.current != null) onMove(drag.current, ...point(e)); }}
      onPointerUp={() => { drag.current = null; }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={slide.image} alt="" draggable={false} className="block h-[420px] w-auto max-w-full select-none" />
      {slide.hotspots.map((h, hi) => {
        const [dx, dy] = DIR_VECTOR[h.dir];
        const active = selected === `${si}:${hi}`;
        return (
          <div key={hi} className="absolute" style={{ left: `${h.x}%`, top: `${h.y}%` }}>
            <span
              className="absolute left-0 top-0 block h-px origin-left bg-gray-900/70"
              style={{ width: 40, transform: `rotate(${Math.atan2(dy, dx)}rad)` }}
            />
            <button
              type="button"
              onPointerDown={(e) => { if (!canEdit) return; e.currentTarget.setPointerCapture(e.pointerId); drag.current = hi; onSelect(`${si}:${hi}`); }}
              onClick={(e) => { e.stopPropagation(); onSelect(`${si}:${hi}`); }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded-full text-[11px] font-bold flex items-center justify-center border-2 shadow touch-none ${active ? "bg-[var(--color-primary)] text-white border-white" : h.product ? "bg-white text-gray-900 border-gray-900" : "bg-red-500 text-white border-white"}`}
            >
              {hi + 1}
            </button>
          </div>
        );
      })}
    </div>
  );
}

function ProductPicker({ value, onChange, disabled }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState(null);
  const timer = useRef(null);
  const wrap = useRef(null);

  useEffect(() => {
    const close = (e) => { if (!wrap.current?.contains(e.target)) setResults(null); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const search = (q) => {
    setQuery(q);
    clearTimeout(timer.current);
    if (!q.trim()) return setResults(null);
    timer.current = setTimeout(async () => {
      const res = await fetch(`/api/admin/discounts/search?type=product&q=${encodeURIComponent(q.trim())}`).catch(() => null);
      const data = await res?.json().catch(() => ({}));
      setResults(data?.items || []);
    }, 300);
  };

  if (value) {
    return (
      <div className="flex items-center gap-2 rounded-lg bg-gray-50 px-2 py-1.5">
        {value.image ? <img src={value.image} alt="" className="w-8 h-8 rounded object-cover" /> : <FiPackage className="text-gray-300" />}
        <span className="flex-1 truncate text-xs font-bold text-gray-800">{value.label}</span>
        {!disabled && <button type="button" onClick={() => onChange(null)} className="text-[11px] font-bold text-gray-400 hover:text-red-500">تغییر</button>}
      </div>
    );
  }

  return (
    <div ref={wrap} className="relative">
      <FiSearch className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400" size={14} />
      <input
        value={query}
        disabled={disabled}
        onChange={(e) => search(e.target.value)}
        placeholder="جستجوی محصول…"
        className="w-full rounded-lg border-2 border-red-200 bg-white pr-8 pl-2 py-1.5 text-xs font-bold outline-none focus:border-[var(--color-primary)]"
      />
      {results && (
        <ul className="absolute z-50 inset-x-0 mt-1 max-h-56 overflow-y-auto rounded-xl border border-gray-200 bg-white shadow-2xl">
          {results.length === 0 && <li className="px-3 py-2.5 text-center text-xs font-bold text-gray-400">موردی یافت نشد</li>}
          {results.map((item) => (
            <li key={item._id}>
              <button
                type="button"
                onMouseDown={(e) => { e.preventDefault(); onChange({ _id: String(item._id), label: item.label, image: item.image || null }); setQuery(""); setResults(null); }}
                className="w-full flex items-center gap-2 px-3 py-2 text-right hover:bg-gray-50"
              >
                {item.image ? <img src={item.image} alt="" className="w-8 h-8 rounded object-cover" /> : <FiPackage className="text-gray-300" />}
                <span className="truncate text-xs font-bold text-gray-800">{item.label}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function IconBtn({ children, label, danger, ...props }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`w-8 h-8 flex items-center justify-center rounded-lg transition-colors disabled:opacity-30 ${danger ? "bg-red-50 text-red-500 hover:bg-red-500 hover:text-white" : "bg-gray-50 text-gray-600 hover:bg-gray-100"}`}
      {...props}
    >
      {children}
    </button>
  );
}
