"use client";

import { useState } from "react";
import useSWR from "swr";
import Link from "next/link";
import ImageUpload from "@/components/admin/ImageUpload";
import { useAdminPermissions } from "@/components/admin/AdminPermissionProvider";

const endpoint = "/api/admin/home-highlights";
const blankCard = () => ({ key: crypto.randomUUID(), title: "", subtitle: "", icon: "" });

function Editor({ initial, mutate }) {
  const { can, canRoute } = useAdminPermissions();
  const [cards, setCards] = useState(() => initial.cards.map((card, index) => ({ ...card, key: index })));
  const [showCategories, setShowCategories] = useState(initial.showCategories);
  const [uploads, setUploads] = useState(0);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const changeCard = (key, patch) => setCards(current => current.map(card =>
    card.key === key ? { ...card, ...patch } : card));
  const move = (index, step) => setCards(current => {
    const next = current.slice();
    [next[index], next[index + step]] = [next[index + step], next[index]];
    return next;
  });

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch(endpoint, { method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ showCategories, cards: cards.map(({ title, subtitle, icon }) => ({ title, subtitle, icon: icon || "" })) }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "ذخیره انجام نشد");
      await mutate(data, false);
      setMessage("تغییرات ذخیره شد.");
    } catch (error) {
      setMessage(error.message || "خطا در ذخیره");
    } finally {
      setSaving(false);
    }
  }

  return <form dir="rtl" onSubmit={save} className="max-w-4xl space-y-5">
    <Link className="text-sm underline" href="/p-admin/admin-pages?tab=home">بازگشت به مدیریت صفحه اصلی</Link>
    <h1 className="text-xl font-bold">مزیت‌ها و دسته‌بندی‌ها</h1>
    <fieldset disabled={saving || !can("homeHighlights.edit")} className="space-y-4">
      <legend className="mb-3 font-bold">کارت‌های مزیت رقابتی</legend>
      {cards.map((card, index) => <fieldset key={card.key} className="rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-card)] p-4">
        <legend className="px-2 text-sm">کارت {(index + 1).toLocaleString("fa-IR")}</legend>
        <div className="grid items-start gap-4 sm:grid-cols-[9rem_1fr]">
          <ImageUpload compact label="آیکون کارت" folder="home/advantages" value={card.icon}
            onChange={icon => changeCard(card.key, { icon })} onUploadingChange={busy => setUploads(n => n + (busy ? 1 : -1))} />
          <div className="grid gap-3">
            <label>عنوان<input required maxLength={80} value={card.title} onChange={e => changeCard(card.key, { title: e.target.value })} className="block w-full rounded-lg border p-2" /></label>
            <label>زیرعنوان<textarea required maxLength={240} value={card.subtitle} onChange={e => changeCard(card.key, { subtitle: e.target.value })} className="block w-full rounded-lg border p-2" /></label>
          </div>
        </div>
        <div className="mt-3 flex gap-4 text-sm">
          <button type="button" disabled={!index} className="disabled:opacity-40" onClick={() => move(index, -1)}>انتقال به بالا</button>
          <button type="button" disabled={index === cards.length - 1} className="disabled:opacity-40" onClick={() => move(index, 1)}>انتقال به پایین</button>
          <button type="button" onClick={() => setCards(current => current.filter(item => item.key !== card.key))}>حذف کارت</button>
        </div>
      </fieldset>)}
      <button type="button" disabled={cards.length >= 24} className="rounded-lg border px-4 py-2" onClick={() => setCards(current => [...current, blankCard()])}>افزودن کارت</button>
      <div className="rounded-xl border p-4">
        <label className="flex items-center gap-2"><input type="checkbox" checked={showCategories} onChange={e => setShowCategories(e.target.checked)} />نمایش نوار همهٔ دسته‌بندی‌ها</label>
        {canRoute("/p-admin/admin-categories") && <Link className="mt-2 inline-block text-sm underline" href="/p-admin/admin-categories">ویرایش نام، آیکون و ترتیب دسته‌بندی‌ها</Link>}
      </div>
      <button disabled={uploads > 0 || saving} className="rounded-lg bg-[var(--color-primary)] px-5 py-2 text-white disabled:opacity-50">{saving ? "در حال ذخیره…" : "ذخیره تغییرات"}</button>
    </fieldset>
    <p role="status">{message}</p>
  </form>;
}

export default function HighlightsPage() {
  const { data, error, mutate } = useSWR(endpoint);
  if (error) return <p>بارگذاری تنظیمات انجام نشد.</p>;
  if (!data) return <p>در حال بارگذاری…</p>;
  return <Editor initial={data} mutate={mutate} />;
}
