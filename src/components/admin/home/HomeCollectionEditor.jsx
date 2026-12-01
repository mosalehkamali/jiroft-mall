"use client";

import Link from "next/link";
import { useState } from "react";
import useSWR from "swr";
import { FiArrowRight, FiArrowUp, FiArrowDown, FiTrash2, FiPlus, FiSave, FiAward, FiImage, FiHome, FiPackage } from "react-icons/fi";
import ImageUpload from "@/components/admin/ImageUpload";
import AdminLoader from "@/components/admin/AdminLoader";
import { useAdminPermissions } from "@/components/admin/AdminPermissionProvider";
import { confirmDelete, showSuccess, showError } from "@/lib/swal";
import { showToast } from "@/lib/toast";
import styles from "./BenefitEditor.module.css";

const panel = "rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-card)] p-4 sm:p-5";
const button = "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-[var(--admin-border)] px-3 text-sm font-bold hover:bg-[var(--color-primary-soft)] disabled:opacity-40";
const iconButton = button + " w-10 px-0";

function Editor({ initial, endpoint, mutate, gallery }) {
  const { can } = useAdminPermissions();
  const [rows, setRows] = useState(() => gallery
    ? initial.items.filter(item => initial.categories.some(c => c._id === item.categoryId)).map(item => ({ ...item, key: item.categoryId }))
    : initial.cards.map((card, key) => ({ ...card, key })));
  const [enabled, setEnabled] = useState(initial.enabled ?? true);
  const [selected, setSelected] = useState("");
  const [uploads, setUploads] = useState(0);
  const [saving, setSaving] = useState(false);
  const categories = new Map(initial.categories?.map(c => [c._id, c]));
  const used = new Set(rows.map(row => row.categoryId));
  const available = Array.from(categories.values()).filter(c => !used.has(c._id));
  const update = (key, patch) => setRows(list => list.map(row => row.key === key ? { ...row, ...patch } : row));
  function add() {
    const row = gallery ? { key: selected, categoryId: selected, image: "" } :
      { key: crypto.randomUUID(), title: "", subtitle: "", icon: "" };
    setRows(list => [...list, row]);
    setSelected("");
  }
  function move(index, step) {
    setRows(list => {
      const next = list.slice();
      [next[index], next[index + step]] = [next[index + step], next[index]];
      return next;
    });
  }
  async function remove(key) {
    const title = gallery ? "از گالری صفحهٔ اصلی حذف شود؟" : "این کارت مزیت حذف شود؟";
    if (await confirmDelete(title, "حذف پس از ذخیرهٔ تغییرات اعمال می‌شود.")) {
      setRows(list => list.filter(row => row.key !== key));
    }
  }
  async function save(event) {
    event.preventDefault();
    setSaving(true);
    try {
      const payload = gallery
        ? { enabled, items: rows.map(({ categoryId, image }) => ({ categoryId, image })) }
        : { cards: rows.map(({ title, subtitle, icon, showOnHome = true, showOnProduct = true }) => ({
            title, subtitle, icon, showOnHome, showOnProduct,
          })) };
      const res = await fetch(endpoint, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "ذخیره انجام نشد.");
      await mutate(data, false);
      if (gallery) showSuccess("تغییرات صفحهٔ اصلی ذخیره شد");
      else showToast.success("کارت‌های مزیت ذخیره شدند");
    } catch (error) {
      showError("خطا در ذخیره", error.message);
    } finally {
      setSaving(false);
    }
  }
  const HeadingIcon = gallery ? FiImage : FiAward;
  return <form dir="rtl" onSubmit={save} className={`mx-auto max-w-6xl space-y-5 text-[var(--admin-text)] ${gallery ? "" : styles.editor}`}>
    <Link href="/p-admin/admin-pages?tab=home" className="inline-flex items-center gap-2 text-sm text-[var(--admin-text-muted)]"><FiArrowRight /> صفحهٔ اصلی سایت</Link>
    <header className={`flex items-center gap-4 ${gallery ? "" : styles.heading}`}>
      <span className="grid size-12 place-items-center rounded-2xl bg-[var(--color-primary-soft)] text-[var(--color-primary)]"><HeadingIcon size={24} /></span>
      <div><h1 className="text-xl font-extrabold sm:text-2xl">{gallery ? "گالری دسته‌بندی‌ها" : "مزیت‌های رقابتی"}</h1>
        <p className="mt-1 text-sm text-[var(--admin-text-muted)]">{gallery ? "دسته‌ها را به ترتیب نمایش انتخاب کنید و برای هرکدام عکس بگذارید." : "محتوا و محل نمایش هر کارت را تنظیم کنید."}</p></div>
    </header>
    <fieldset disabled={saving || !can("homeHighlights.edit")} className="min-w-0 space-y-4">
      <div className={panel + " flex flex-wrap items-center gap-3 " + (gallery ? "" : styles.toolbar)}>
        {!gallery && <strong className="me-auto text-sm">{rows.length.toLocaleString("fa-IR")} کارت مزیت</strong>}
        {gallery && <label className="flex flex-wrap items-center gap-2 text-sm font-bold">انتخاب دسته
          <select value={selected} onChange={e => setSelected(e.target.value)} className="be-input max-w-full">
            <option value="">دسته را انتخاب کنید</option>
            {available.map(c => <option key={c._id} value={c._id}>{c.title}</option>)}
          </select>
        </label>}
        <button type="button" onClick={add} disabled={gallery ? !selected : rows.length >= 24} className={button}><FiPlus />{gallery ? "افزودن دسته" : "افزودن کارت"}</button>
        {gallery && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={enabled} onChange={e => setEnabled(e.target.checked)} />نمایش گالری</label>}
        <button type="submit" disabled={uploads > 0 || saving} className="ms-auto inline-flex min-h-10 items-center gap-2 rounded-lg bg-[var(--color-primary)] px-4 font-bold text-white disabled:opacity-50"><FiSave />{saving ? "در حال ذخیره…" : "ذخیره تغییرات"}</button>
      </div>
      {!rows.length && <p className={panel + " text-center text-sm text-[var(--admin-text-muted)]"}>{gallery ? "هنوز دسته‌ای انتخاب نشده است." : "هنوز کارتی اضافه نشده است."}</p>}
      <div className={gallery ? "grid gap-4 lg:grid-cols-2" : styles.list}>{rows.map((row, index) => {
        const category = categories.get(row.categoryId);
        const heading = gallery ? category?.title : row.title || "کارت جدید";
        return <section key={row.key} className={gallery ? panel + " min-w-0 space-y-4" : styles.card}>
          <div className={gallery ? "flex flex-wrap items-center gap-2 border-b border-[var(--admin-border)] pb-3" : styles.cardHead}>
            <h2 className="me-auto break-words font-bold">{heading}</h2>
            <button className={iconButton} type="button" aria-label="انتقال به قبل" title="انتقال به قبل" disabled={!index} onClick={() => move(index,-1)}><FiArrowUp /></button>
            <button className={iconButton} type="button" aria-label="انتقال به بعد" title="انتقال به بعد" disabled={index === rows.length-1} onClick={() => move(index,1)}><FiArrowDown /></button>
            <button className={iconButton + " text-[var(--admin-danger)]"} type="button" aria-label={gallery ? "حذف از گالری" : "حذف کارت"} title={gallery ? "حذف از گالری" : "حذف کارت"} onClick={() => remove(row.key)}><FiTrash2 /></button>
          </div>
          <div className={gallery ? "" : styles.body}>
            <ImageUpload compact className={gallery ? "" : styles.artwork} label={gallery ? "عکس اختصاصی گالری" : "آیکون کارت"} value={gallery ? row.image : row.icon}
              folder={gallery ? "home/category-gallery" : "home/advantages"}
              onChange={value => update(row.key, gallery ? { image: value } : { icon: value })}
              onUploadingChange={busy => setUploads(count => count + (busy ? 1 : -1))} />
            {gallery && !row.image && <div className="mt-3 flex items-center gap-3 rounded-lg bg-[var(--be-well)] p-2 text-xs text-[var(--admin-text-muted)]">
              {category?.image || category?.icon ? <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={category.image || category.icon} alt="" width="52" height="52" className="size-13 rounded-md bg-white object-contain" />
                تصویر فعلی دسته
              </> : "برای این دسته هنوز عکسی انتخاب نشده است."}
            </div>}
            {!gallery && <div className="grid gap-3">
              <label className="be-label">عنوان<input className="be-input mt-1 w-full" required maxLength={80} value={row.title} onChange={e => update(row.key, { title: e.target.value })} /></label>
              <label className="be-label">زیرعنوان<textarea className="be-input mt-1 w-full" rows={2} required maxLength={240} value={row.subtitle} onChange={e => update(row.key, { subtitle: e.target.value })} /></label>
              <fieldset>
                <legend className="be-label">محل نمایش کارت</legend>
                <div className={styles.destinations}>
                  <label><FiHome aria-hidden="true" />صفحهٔ اصلی<input type="checkbox" checked={row.showOnHome !== false} onChange={e => update(row.key, { showOnHome: e.target.checked })} /></label>
                  <label><FiPackage aria-hidden="true" />صفحهٔ محصول<input type="checkbox" checked={row.showOnProduct !== false} onChange={e => update(row.key, { showOnProduct: e.target.checked })} /></label>
                </div>
              </fieldset>
            </div>}
          </div>
        </section>;
      })}</div>
    </fieldset>
  </form>;
}

export default function HomeCollectionEditor({ gallery = false }) {
  const endpoint = gallery ? "/api/admin/home-gallery" : "/api/admin/home-highlights";
  const { data, error, mutate } = useSWR(endpoint);
  if (error) return <p role="alert">بارگذاری تنظیمات انجام نشد. <button onClick={() => mutate()}>تلاش دوباره</button></p>;
  if (!data) return <AdminLoader />;
  return <Editor initial={data} endpoint={endpoint} mutate={mutate} gallery={gallery} />;
}
