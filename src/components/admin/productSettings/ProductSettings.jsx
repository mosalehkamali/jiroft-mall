"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "react-toastify";
import {
  FiArrowDown, FiArrowRight, FiArrowUp, FiEdit3, FiExternalLink, FiLayers, FiPlus, FiSave, FiSettings, FiTrash2,
} from "react-icons/fi";
import Button from "@/components/admin/Button";
import PageHeader from "@/components/admin/PageHeader";
import ImageUpload from "@/components/admin/ImageUpload";
import ProductName from "@/components/common/ProductName";
import { TOP_ITEMS_ROW, TopItemContent, topItemClass } from "@/components/templates/product/ProductTopItemView";
import { getApiErrorMessage } from "@/lib/apiClientError";
import { withReturnTo } from "@/lib/adminReturnTo";
import { confirmDelete } from "@/lib/swal";
import {
  MAX_TOP_ITEMS, TOP_ITEM_ACTIONS, TOP_ITEM_ACTION_LABELS, TOP_ITEM_DISPLAYS, TOP_ITEM_DISPLAY_LABELS,
  TOP_ITEM_LIMITS, emptyTopItem, sanitizeTopItems,
} from "@/lib/productTopItems";

/**
 * صفحه‌ی تنظیماتِ یک محصول (دکمه‌ی چرخ‌دنده روی کارتِ محصول در پنل).
 * هر بخش یک کارتِ بازشونده است؛ اولین بخش «آیتم‌های بالای صفحه».
 */
const FIELDS = ["id", "display", "title", "text", "image", "action", "url", "newTab", "modalTitle"];
// فقط فیلدهای فرم — blockCount و بلوک‌ها هرگز از این صفحه فرستاده نمی‌شوند
const formShape = (item) => Object.fromEntries(FIELDS.map((key) => [key, item[key] ?? (key === "newTab" ? false : "")]));
const snapshot = (items) => JSON.stringify(items.map(formShape));

export default function ProductSettings({ productId, backHref }) {
  const [product, setProduct] = useState(null);
  const [items, setItems] = useState([]);
  const [saved, setSaved] = useState("[]");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  // فقط بارِ اول: <details> را خودِ ادمین باز و بسته می‌کند و رندرهای بعدی نباید آن را عوض کنند
  const [openTopItems, setOpenTopItems] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/product/${productId}/top-items`)
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(getApiErrorMessage(data, "بارگذاری تنظیمات محصول انجام نشد"));
        if (cancelled) return;
        setProduct(data.product);
        setItems(data.items || []);
        setSaved(snapshot(data.items || []));
        setOpenTopItems((data.items || []).length > 0);
      })
      .catch((error) => { if (!cancelled) setLoadError(error.message); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [productId]);

  if (loading) return <div className="a-card p-12 text-center text-sm text-gray-400">در حال بارگذاری…</div>;
  // فرمِ خالی نشان داده نمی‌شود: ذخیره‌اش آیتم‌های موجود را پاک می‌کرد
  if (loadError) {
    return (
      <div className="a-card p-12 text-center">
        <p className="mb-4 text-sm font-bold text-red-500">{loadError}</p>
        <Link href={backHref} className="text-sm font-bold text-[var(--color-primary)] underline">بازگشت</Link>
      </div>
    );
  }

  return (
    <div dir="rtl" className="space-y-4 pb-12">
      <PageHeader
        title={<>تنظیمات محصول · <ProductName name={product?.name} /></>}
        subtitle="بخش‌های مختلفِ نمایشِ این محصول در سایت"
        icon={<FiSettings />}
        actions={<div className="flex flex-wrap items-center gap-2">
          <Link href={backHref}><Button variant="secondary" icon={<FiArrowRight />}>بازگشت</Button></Link>
          <Link href={withReturnTo(`/p-admin/admin-products/edit/${productId}`, backHref)}>
            <Button variant="secondary" icon={<FiEdit3 />}>ویرایش محصول</Button>
          </Link>
          {product?.slug && product?.isActive !== false ? (
            <a href={`/products/${product.slug}`} target="_blank" rel="noopener noreferrer">
              <Button variant="secondary" icon={<FiExternalLink />}>مشاهده در سایت</Button>
            </a>
          ) : null}
        </div>}
      />

      <SettingsSection
        title="آیتم‌های بالای صفحه"
        description="کارت، دکمه یا متن زیرِ نامِ محصول (جای توضیحِ کوتاه) — با لینک یا مودالِ بلوکی"
        badge={items.length ? `${items.length.toLocaleString("fa-IR")} آیتم` : null}
        defaultOpen={openTopItems}
      >
        <TopItemsEditor
          productId={productId}
          productName={product?.name}
          backHref={backHref}
          items={items}
          setItems={setItems}
          saved={saved}
          setSaved={setSaved}
        />
      </SettingsSection>
    </div>
  );
}

function SettingsSection({ title, description, badge, defaultOpen, children }) {
  return (
    <details open={defaultOpen} className="a-card group overflow-hidden">
      <summary className="flex cursor-pointer list-none items-center gap-3 p-4 [&::-webkit-details-marker]:hidden">
        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--admin-radius)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]">
          <FiLayers />
        </span>
        <span className="min-w-0 flex-1">
          <strong className="block text-sm">{title}</strong>
          <small className="block text-xs text-gray-400">{description}</small>
        </span>
        {badge ? <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-[11px] font-bold text-gray-600">{badge}</span> : null}
        <span className="text-xs font-bold text-[var(--color-primary)] group-open:hidden">افزودن / ویرایش</span>
        <span className="hidden text-xs font-bold text-gray-400 group-open:inline">بستن</span>
      </summary>
      <div className="border-t p-4" style={{ borderColor: "var(--admin-border)" }}>{children}</div>
    </details>
  );
}

function TopItemsEditor({ productId, productName, backHref, items, setItems, saved, setSaved }) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const [uploads, setUploads] = useState(0);
  const dirty = snapshot(items) !== saved;

  useEffect(() => {
    const warn = (event) => { if (dirty) event.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const settingsHref = withReturnTo(`/p-admin/admin-products/${productId}/settings`, backHref);
  const modalHref = (item) => withReturnTo(`/p-admin/admin-products/${productId}/settings/top-items/${item.id}`, settingsHref);

  const change = (updater) => { setItems(updater); setErrors({}); };
  const update = (index, patch) => change((list) => list.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  const move = (index, delta) => change((list) => {
    const next = [...list];
    const [item] = next.splice(index, 1);
    next.splice(index + delta, 0, item);
    return next;
  });
  const remove = async (index) => {
    const item = items[index];
    if (item.blockCount > 0 || item.title) {
      const ok = await confirmDelete(
        "حذف آیتم",
        item.blockCount > 0
          ? `«${item.title || "بدون عنوان"}» و محتوای مودالش (${item.blockCount.toLocaleString("fa-IR")} بلوک) پس از ذخیره حذف می‌شوند.`
          : `«${item.title}» پس از ذخیره حذف می‌شود.`,
      );
      if (!ok) return;
    }
    change((list) => list.filter((_, i) => i !== index));
  };
  const add = () => change((list) => [...list, { ...emptyTopItem(), blockCount: 0 }]);

  /** ذخیره؛ در صورتِ موفقیت فهرستِ تازه را برمی‌گرداند. */
  const save = async () => {
    const payload = items.map(formShape);
    const check = sanitizeTopItems(payload);
    if (Object.keys(check.errors).length) {
      setErrors(check.errors);
      toast.error(check.errors.list || "برخی آیتم‌ها کامل نیستند");
      return null;
    }
    setSaving(true);
    try {
      const response = await fetch(`/api/product/${productId}/top-items`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: payload }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (data?.fieldErrors) setErrors(data.fieldErrors);
        throw new Error(getApiErrorMessage(data, "ذخیره انجام نشد"));
      }
      setItems(data.items);
      setSaved(snapshot(data.items));
      toast.success("ذخیره شد");
      return data.items;
    } catch (error) {
      toast.error(error.message);
      return null;
    } finally {
      setSaving(false);
    }
  };

  // تغییراتِ ذخیره‌نشده پیش از رفتن به ویرایشگرِ مودال ذخیره می‌شوند (آیتمِ تازه هنوز در دیتابیس نیست)
  const openModalEditor = async (index) => {
    const list = dirty ? await save() : items;
    if (list?.[index]) router.push(modalHref(list[index]));
  };

  return (
    <div className="space-y-4">
      <p className="text-xs leading-6 text-gray-500">
        وقتی دست‌کم یک آیتم وجود دارد، این آیتم‌ها زیرِ نامِ محصول و <strong>به‌جای توضیحِ کوتاه</strong> نمایش داده
        می‌شوند. با حذفِ همه‌ی آیتم‌ها، توضیحِ کوتاه دوباره دیده می‌شود.
      </p>

      {errors.list ? <p className="text-xs font-bold text-red-500">! {errors.list}</p> : null}

      {items.length === 0 ? (
        <div className="rounded-[var(--admin-radius)] border border-dashed p-8 text-center text-sm text-gray-400" style={{ borderColor: "var(--admin-border-strong)" }}>
          هنوز آیتمی اضافه نشده است.
        </div>
      ) : (
        <ol className="space-y-3">
          {items.map((item, index) => (
            <TopItemForm
              key={item.id}
              item={item}
              index={index}
              count={items.length}
              errors={errors}
              onChange={(patch) => update(index, patch)}
              onMove={(delta) => move(index, delta)}
              onRemove={() => remove(index)}
              onOpenModal={() => openModalEditor(index)}
              modalHref={dirty ? null : modalHref(item)}
              saving={saving}
              trackUpload={(busy) => setUploads((count) => Math.max(0, count + (busy ? 1 : -1)))}
            />
          ))}
        </ol>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" icon={<FiPlus />} onClick={add} disabled={items.length >= MAX_TOP_ITEMS}>
          افزودن آیتم
        </Button>
        <span className="text-[11px] text-gray-400">
          {items.length.toLocaleString("fa-IR")} از {MAX_TOP_ITEMS.toLocaleString("fa-IR")} · {dirty ? "تغییرات ذخیره‌نشده" : "بدون تغییر"}
        </span>
        <Button className="mr-auto" icon={<FiSave />} loading={saving} disabled={uploads > 0 || !dirty} onClick={save}>
          {uploads > 0 ? "در حال بارگذاری تصویر…" : "ذخیره آیتم‌ها"}
        </Button>
      </div>

      {items.length ? (
        <div>
          <p className="mb-2 text-[11px] font-bold text-gray-500">پیش‌نمایش (زیرِ نامِ محصول)</p>
          {/* site-colors: رنگ‌های سایت، نه سبزِ پنل */}
          <div className="site-colors rounded-[var(--admin-radius)] border bg-white p-4 sm:p-6" style={{ borderColor: "var(--admin-border)" }} dir="rtl">
            <p className="mb-4 text-xl font-bold text-[var(--color-dark)] sm:text-2xl"><ProductName name={productName} /></p>
            <div className={TOP_ITEMS_ROW}>
              {items.map((item) => {
                const active = item.action === "link" ? Boolean(item.url) : item.action === "modal";
                return (
                  <div key={item.id} className={topItemClass(item, active)}>
                    <TopItemContent item={{ ...item, title: item.title || "…" }} active={active} />
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Segmented({ label, value, options, labels, onChange, error }) {
  return (
    <div>
      <span className="be-label">{label}</span>
      <div role="radiogroup" aria-label={label} className="inline-flex flex-wrap overflow-hidden rounded-[var(--admin-radius)] border" style={{ borderColor: "var(--admin-border-strong)" }}>
        {options.map((option) => (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={value === option}
            onClick={() => onChange(option)}
            className={`px-3 py-1.5 text-xs font-bold transition-colors ${value === option ? "bg-[var(--color-primary)] text-white" : "bg-white text-gray-600 hover:bg-gray-50"}`}
          >
            {labels[option]}
          </button>
        ))}
      </div>
      {error ? <p className="mt-1 text-[11px] font-bold text-red-500">! {error}</p> : null}
    </div>
  );
}

function FieldError({ message }) {
  return message ? <p className="mt-1 text-[11px] font-bold text-red-500">! {message}</p> : null;
}

const TITLE_LABELS = { card: "عنوانِ کارت", button: "متنِ دکمه", text: "متن" };

function TopItemForm({ item, index, count, errors, onChange, onMove, onRemove, onOpenModal, modalHref, saving, trackUpload }) {
  const err = (field) => errors[`${index}.${field}`];
  const id = (field) => `top-item-${item.id}-${field}`;

  return (
    <li className="a-card overflow-hidden">
      <div className="flex items-center gap-2 border-b bg-gray-50 px-3 py-2" style={{ borderColor: "var(--admin-border)" }}>
        <span className="text-xs font-bold text-gray-500">آیتم {(index + 1).toLocaleString("fa-IR")}</span>
        <span className="min-w-0 flex-1 truncate text-xs text-gray-400">
          {TOP_ITEM_DISPLAY_LABELS[item.display]} · {TOP_ITEM_ACTION_LABELS[item.action]}
        </span>
        <button type="button" className="be-act p-1.5 disabled:opacity-30" aria-label="انتقال به بالا" title="انتقال به بالا" disabled={index === 0} onClick={() => onMove(-1)}><FiArrowUp /></button>
        <button type="button" className="be-act p-1.5 disabled:opacity-30" aria-label="انتقال به پایین" title="انتقال به پایین" disabled={index === count - 1} onClick={() => onMove(1)}><FiArrowDown /></button>
        <button type="button" className="be-act p-1.5 text-red-500" aria-label="حذف آیتم" title="حذف آیتم" onClick={onRemove}><FiTrash2 /></button>
      </div>

      <div className="space-y-4 p-4">
        <div className="flex flex-wrap gap-4">
          <Segmented
            label="نمایش"
            value={item.display}
            options={TOP_ITEM_DISPLAYS}
            labels={TOP_ITEM_DISPLAY_LABELS}
            onChange={(display) => onChange({ display })}
            error={err("display")}
          />
          <Segmented
            label="با کلیک"
            value={item.action}
            options={TOP_ITEM_ACTIONS}
            labels={TOP_ITEM_ACTION_LABELS}
            onChange={(action) => onChange({ action })}
          />
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className={item.display === "text" ? "md:col-span-2" : ""}>
            <label className="be-label" htmlFor={id("title")}>{TITLE_LABELS[item.display] || "متن"}</label>
            {item.display === "text" ? (
              <textarea id={id("title")} rows={2} maxLength={TOP_ITEM_LIMITS.title} className="be-input w-full" value={item.title} onChange={(e) => onChange({ title: e.target.value })} />
            ) : (
              <input id={id("title")} maxLength={TOP_ITEM_LIMITS.title} className="be-input w-full" value={item.title} onChange={(e) => onChange({ title: e.target.value })} />
            )}
            <FieldError message={err("title")} />
          </div>

          {item.display === "card" ? (
            <div>
              <label className="be-label" htmlFor={id("text")}>توضیحِ کارت (اختیاری)</label>
              <textarea id={id("text")} rows={2} maxLength={TOP_ITEM_LIMITS.text} className="be-input w-full" value={item.text || ""} onChange={(e) => onChange({ text: e.target.value })} />
            </div>
          ) : null}

          {item.display === "card" ? (
            <div className="md:col-span-2">
              <span className="be-label">تصویر یا آیکنِ کارت (اختیاری)</span>
              <ImageUpload compact folder="product" value={item.image || ""} onChange={(image) => onChange({ image: image || "" })} onUploadingChange={trackUpload} />
              <FieldError message={err("image")} />
            </div>
          ) : null}
        </div>

        {item.action === "link" ? (
          <div className="grid gap-4 md:grid-cols-[1fr_auto] md:items-end">
            <div>
              <label className="be-label" htmlFor={id("url")}>لینک</label>
              <input id={id("url")} dir="ltr" placeholder="/products/… یا https://…" className="be-input w-full text-left" value={item.url || ""} onChange={(e) => onChange({ url: e.target.value })} />
              <FieldError message={err("url")} />
            </div>
            <label className="inline-flex items-center gap-2 pb-1.5 text-xs font-bold text-gray-600">
              <input type="checkbox" className="be-check" checked={item.newTab === true} onChange={(e) => onChange({ newTab: e.target.checked })} />
              باز شدن در تبِ جدید
            </label>
          </div>
        ) : null}

        {item.action === "modal" ? (
          <div className="grid gap-4 md:grid-cols-[1fr_auto] md:items-end">
            <div>
              <label className="be-label" htmlFor={id("modalTitle")}>عنوانِ مودال (اختیاری — پیش‌فرض: متنِ آیتم)</label>
              <input id={id("modalTitle")} maxLength={TOP_ITEM_LIMITS.modalTitle} className="be-input w-full" value={item.modalTitle || ""} onChange={(e) => onChange({ modalTitle: e.target.value })} />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className={`text-[11px] font-bold ${item.blockCount ? "text-gray-500" : "text-amber-600"}`}>
                {item.blockCount ? `${item.blockCount.toLocaleString("fa-IR")} بلوک` : "محتوا ندارد — روی سایت کلیک‌پذیر نیست"}
              </span>
              {modalHref ? (
                <Link href={modalHref}><Button size="sm" icon={<FiEdit3 />}>ویرایش محتوای مودال</Button></Link>
              ) : (
                <Button size="sm" icon={<FiEdit3 />} loading={saving} onClick={onOpenModal}>ذخیره و ویرایش محتوای مودال</Button>
              )}
            </div>
          </div>
        ) : null}
      </div>
    </li>
  );
}
