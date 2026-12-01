"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  FiArrowRight, FiCheckCircle, FiEye, FiFilm, FiImage, FiLink, FiLoader, FiMonitor,
  FiRotateCcw, FiSave, FiSmartphone, FiTrash2, FiUploadCloud, FiX,
} from "react-icons/fi";
import storeConfig from "base/store.config";
import { useAdminPermissions } from "@/components/admin/AdminPermissionProvider";
import {
  EMPTY_TOP_BANNER, TOP_BANNER_ACCEPT, TOP_BANNER_FOLDER, TOP_BANNER_KEY, TOP_BANNER_VIDEO_MAX_BYTES,
  isTopBannerVideo, topBannerExtraUploadKind, validateTopBanner,
} from "@/lib/topBanner";

const IMAGE_MAX_BYTES = 5 * 1024 * 1024;
const IMAGE_TYPES = /^image\/(jpeg|png|webp|avif)$/;
const FORMATS = ["JPG", "PNG", "WebP", "AVIF", "GIF", "MP4", "WebM"];

const card = "rounded-[var(--admin-radius-lg)] border border-[var(--admin-border)] bg-[var(--admin-card)] shadow-[var(--admin-shadow-sm)]";

// Same checks the server makes, so a wrong file is refused before it is sent.
function checkFile(file) {
  const kind = topBannerExtraUploadKind(file);
  if (!kind && !IMAGE_TYPES.test(file.type) && !/\.(jpe?g|png|webp|avif)$/i.test(file.name)) return "فرمت فایل پشتیبانی نمی‌شود.";
  const max = kind === "video" ? TOP_BANNER_VIDEO_MAX_BYTES : IMAGE_MAX_BYTES;
  if (file.size > max) return `حجم فایل بیشتر از ${kind === "video" ? "۱۵" : "۵"} مگابایت است.`;
  return "";
}

// XHR rather than fetch: fetch reports no upload progress, and a 15MB video deserves a bar.
function uploadFile(file, onProgress) {
  return new Promise((resolve, reject) => {
    const body = new FormData();
    body.append("file", file);
    body.append("folder", TOP_BANNER_FOLDER);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/upload");
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      let data = {};
      try { data = JSON.parse(xhr.responseText); } catch { /* non-JSON error page */ }
      if (xhr.status >= 200 && xhr.status < 300 && data.url) resolve(data.url);
      else reject(new Error(data.error || "بارگذاری ناموفق بود."));
    };
    xhr.onerror = () => reject(new Error("ارتباط با سرور برقرار نشد."));
    xhr.send(body);
  });
}

function Media({ src, className }) {
  if (!src) return null;
  return isTopBannerVideo(src)
    ? <video src={src} className={className} autoPlay muted loop playsInline />
    // eslint-disable-next-line @next/next/no-img-element
    : <img src={src} alt="" className={className} />;
}

function MediaField({ icon: Icon, title, size, hint, value, onChange, onBusy, disabled }) {
  const inputRef = useRef(null);
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState("");
  const [over, setOver] = useState(false);
  const busy = progress !== null;

  async function take(file) {
    if (!file || disabled || busy) return;
    const problem = checkFile(file);
    if (problem) { setError(problem); return; }
    setError("");
    setProgress(0);
    onBusy(true);
    try {
      onChange(await uploadFile(file, setProgress));
    } catch (err) {
      setError(err.message);
    } finally {
      setProgress(null);
      onBusy(false);
    }
  }

  const kind = !value ? null : isTopBannerVideo(value) ? "ویدیو" : /\.gif$/i.test(value.split("?")[0]) ? "GIF" : "تصویر";

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-[var(--admin-radius)] bg-[var(--admin-primary-soft,#e8efe9)] text-[var(--color-primary)]">
            <Icon size={18} />
          </span>
          <div>
            <p className="text-sm font-bold text-[var(--admin-text)]">{title}</p>
            <p className="text-xs text-[var(--admin-text-muted)]">پیشنهاد: <span dir="ltr" style={{ direction: "ltr", unicodeBidi: "isolate" }}>{size}</span> پیکسل</p>
          </div>
        </div>
        {kind && <span className="rounded-full border border-[var(--admin-border)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--admin-text-muted)]">{kind}</span>}
      </div>

      <div
        onDragOver={(e) => { e.preventDefault(); if (!disabled) setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files?.[0]); }}
        className={`relative flex min-h-36 flex-col items-center justify-center overflow-hidden rounded-[var(--admin-radius-lg)] border-2 border-dashed transition-colors ${
          over ? "border-[var(--color-primary)] bg-[var(--admin-primary-soft,#e8efe9)]" : value ? "border-[var(--admin-border)] bg-[repeating-conic-gradient(#f3f4f1_0%_25%,#fff_0%_50%)] bg-[length:16px_16px]" : "border-[var(--admin-border-strong)] bg-[var(--admin-bg)]"
        }`}
      >
        {value ? (
          <Media src={value} className="max-h-48 w-full object-contain" />
        ) : (
          <button type="button" disabled={disabled || busy} onClick={() => inputRef.current?.click()}
            className="flex flex-col items-center gap-2 px-6 py-8 text-center text-[var(--admin-text-muted)] transition-colors hover:text-[var(--color-primary)] disabled:cursor-not-allowed">
            <FiUploadCloud size={30} />
            <span className="text-sm font-bold">فایل را اینجا رها کنید یا کلیک کنید</span>
            <span className="text-xs">{hint}</span>
          </button>
        )}
        {busy && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-white/85 backdrop-blur-sm">
            <FiLoader className="animate-spin text-[var(--color-primary)]" size={22} />
            <div className="h-1.5 w-2/3 overflow-hidden rounded-full bg-[var(--admin-border)]">
              <div className="h-full rounded-full bg-[var(--color-primary)] transition-[width]" style={{ width: `${progress}%` }} />
            </div>
            <span className="text-xs font-bold text-[var(--admin-text)]">در حال بارگذاری… {progress}٪</span>
          </div>
        )}
      </div>

      <input ref={inputRef} type="file" accept={TOP_BANNER_ACCEPT} className="sr-only" tabIndex={-1}
        onChange={(e) => { take(e.target.files?.[0]); e.target.value = ""; }} />

      {value && (
        <div className="flex gap-2">
          <button type="button" disabled={disabled || busy} onClick={() => inputRef.current?.click()}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-[var(--admin-radius)] border border-[var(--admin-border)] py-2 text-xs font-bold text-[var(--admin-text)] transition-colors hover:border-[var(--color-primary)] hover:text-[var(--color-primary)] disabled:opacity-50">
            <FiUploadCloud size={14} /> تعویض فایل
          </button>
          <button type="button" disabled={disabled || busy} onClick={() => onChange("")}
            className="flex items-center justify-center gap-1.5 rounded-[var(--admin-radius)] border border-[var(--admin-border)] px-3 py-2 text-xs font-bold text-[var(--admin-danger)] transition-colors hover:border-[var(--admin-danger)] hover:bg-red-50 disabled:opacity-50">
            <FiTrash2 size={14} /> حذف
          </button>
        </div>
      )}
      {error && <p role="alert" className="text-xs font-bold text-[var(--admin-danger)]">{error}</p>}
    </div>
  );
}

// What the storefront shows: the banner above a stand-in of the dark navbar.
function Preview({ form }) {
  const [device, setDevice] = useState("desktop");
  const src = device === "mobile" ? form.mobileImage || form.image : form.image;
  const mobile = device === "mobile";
  return (
    <section className={`${card} overflow-hidden`}>
      <div className="flex items-center justify-between border-b border-[var(--admin-border)] px-5 py-3">
        <p className="flex items-center gap-2 text-sm font-bold text-[var(--admin-text)]"><FiEye size={16} /> پیش‌نمایش زنده</p>
        <div role="tablist" className="flex rounded-[var(--admin-radius)] bg-[var(--admin-bg)] p-1">
          {[["desktop", FiMonitor, "دسکتاپ"], ["mobile", FiSmartphone, "موبایل"]].map(([key, Icon, label]) => (
            <button key={key} type="button" role="tab" aria-selected={device === key} onClick={() => setDevice(key)}
              className={`flex items-center gap-1.5 rounded-[var(--admin-radius-sm)] px-3 py-1.5 text-xs font-bold transition-all ${device === key ? "bg-white text-[var(--color-primary)] shadow-[var(--admin-shadow-sm)]" : "text-[var(--admin-text-muted)]"}`}>
              <Icon size={14} /> {label}
            </button>
          ))}
        </div>
      </div>
      <div className="bg-[var(--admin-bg)] p-5">
        <div className={`mx-auto overflow-hidden rounded-[var(--admin-radius-lg)] border border-[var(--admin-border-strong)] bg-white shadow-[var(--admin-shadow)] transition-all duration-300 ${mobile ? "max-w-[360px]" : "max-w-full"}`}>
          {form.enabled && src ? (
            <div className="relative">
              <Media src={src} className="block h-auto w-full" />
              <span className="absolute end-2 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-full bg-black/70 text-xs text-white"><FiX /></span>
            </div>
          ) : (
            <div className="grid h-10 place-items-center bg-[repeating-linear-gradient(45deg,#f3f4f1,#f3f4f1_8px,#fff_8px,#fff_16px)] text-[11px] font-bold text-[var(--admin-text-muted)]">
              {form.enabled ? "هنوز فایلی انتخاب نشده" : "بنر خاموش است و نمایش داده نمی‌شود"}
            </div>
          )}
          <div className={`flex items-center bg-[#20232a] px-4 ${mobile ? "h-12 justify-between" : "h-14 gap-4"}`}>
            {mobile && <span className="flex flex-col gap-1">{[0, 1, 2].map((i) => <span key={i} className="block h-0.5 w-4 bg-white/80" />)}</span>}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={storeConfig.brand.logoLight || storeConfig.brand.logo} alt="" className={mobile ? "h-7" : "h-8"} />
            {!mobile && [1, 2, 3, 4].map((i) => <span key={i} className="h-2 w-12 rounded-full bg-white/15" />)}
            <span className="ms-auto flex gap-2">{[0, 1, 2].map((i) => <span key={i} className="size-4 rounded-full bg-white/20" />)}</span>
          </div>
          <div className="space-y-2 p-4">{[90, 70, 80].map((w) => <div key={w} className="h-2 rounded-full bg-gray-100" style={{ width: `${w}%` }} />)}</div>
        </div>
        {mobile && !form.mobileImage && form.image && (
          <p className="mt-3 text-center text-xs text-[var(--admin-text-muted)]">فایل موبایل انتخاب نشده؛ همان فایل دسکتاپ در موبایل نمایش داده می‌شود.</p>
        )}
      </div>
    </section>
  );
}

export default function TopBannerPage() {
  const { can } = useAdminPermissions();
  const [form, setForm] = useState(null);
  const [saved, setSaved] = useState(null);
  const [busy, setBusy] = useState({});
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const editable = can("homeBanners.edit");
  const uploading = Object.values(busy).some(Boolean);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(`/api/admin/site-settings?key=${TOP_BANNER_KEY}`, { signal: controller.signal, cache: "no-store" });
        if (!response.ok) throw new Error();
        const { value } = await response.json();
        if (controller.signal.aborted) return;
        const loaded = { ...EMPTY_TOP_BANNER, ...value };
        setForm(loaded);
        setSaved(loaded);
      } catch {
        if (!controller.signal.aborted) setNotice({ type: "error", text: "دریافت تنظیمات بنر ناموفق بود." });
      }
    }
    load();
    return () => controller.abort();
  }, [attempt]);

  const change = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
    setNotice(null);
  };
  const setBusyFor = (field) => (value) => setBusy((current) => ({ ...current, [field]: value }));

  const dirty = form && saved && JSON.stringify(form) !== JSON.stringify(saved);
  const hrefError = form?.href.trim() && validateTopBanner({ ...EMPTY_TOP_BANNER, href: form.href.trim() });

  async function save(event) {
    event.preventDefault();
    if (!editable || saving || uploading) return;
    const value = { ...form, href: form.href.trim() };
    const error = validateTopBanner(value);
    if (error) { setNotice({ type: "error", text: error }); return; }
    setSaving(true);
    setNotice(null);
    try {
      const response = await fetch("/api/admin/site-settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: TOP_BANNER_KEY, value }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || data.message || "ذخیره تنظیمات ناموفق بود.");
      const stored = { ...EMPTY_TOP_BANNER, ...data.value };
      setForm(stored);
      setSaved(stored);
      setNotice({ type: "success", text: "تنظیمات بنر ذخیره شد و روی سایت اعمال شد." });
    } catch (err) {
      setNotice({ type: "error", text: err instanceof TypeError ? "ارتباط با سرور برقرار نشد." : err.message });
    } finally {
      setSaving(false);
    }
  }

  if (!form) {
    return (
      <section dir="rtl" className="mx-auto max-w-5xl space-y-4">
        {notice ? (
          <div className={`${card} flex items-center justify-between p-5`}>
            <p className="text-sm text-[var(--admin-danger)]">{notice.text}</p>
            <button type="button" className="text-sm font-bold text-[var(--color-primary)] underline" onClick={() => { setNotice(null); setAttempt(attempt + 1); }}>تلاش دوباره</button>
          </div>
        ) : (
          <div className={`${card} flex items-center gap-3 p-5 text-sm text-[var(--admin-text-muted)]`}><FiLoader className="animate-spin" /> در حال دریافت تنظیمات…</div>
        )}
      </section>
    );
  }

  return (
    <form dir="rtl" onSubmit={save} className="mx-auto max-w-5xl space-y-5 pb-28">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <Link href="/p-admin/admin-pages?tab=home" className="inline-flex items-center gap-1 text-xs font-bold text-[var(--admin-text-muted)] hover:text-[var(--color-primary)]">
            <FiArrowRight size={14} /> صفحات سایت
          </Link>
          <h1 className="text-xl font-bold text-[var(--admin-text)]">بنر بالای نوبار</h1>
          <p className="text-sm text-[var(--admin-text-muted)]">نوار تبلیغاتی که در همه‌ی صفحه‌ها بالای منو می‌ماند؛ تصویر، GIF یا ویدیوی کوتاه.</p>
        </div>
        <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${saved?.enabled ? "bg-[var(--admin-primary-soft,#e8efe9)] text-[var(--admin-success)]" : "bg-gray-100 text-[var(--admin-text-muted)]"}`}>
          <span className={`size-2 rounded-full ${saved?.enabled ? "bg-[var(--admin-success)]" : "bg-gray-400"}`} />
          {saved?.enabled ? "روی سایت فعال است" : "خاموش"}
        </span>
      </header>

      {!editable && (
        <p className="rounded-[var(--admin-radius)] border border-[var(--admin-border)] bg-[var(--admin-bg)] px-4 py-3 text-sm text-[var(--admin-text-muted)]">
          دسترسی شما فقط مشاهده است.
        </p>
      )}

      <fieldset disabled={!editable || saving} className="contents">
        <label className={`${card} flex cursor-pointer items-center justify-between gap-4 p-5`}>
          <span>
            <span className="block text-sm font-bold text-[var(--admin-text)]">نمایش بنر در فروشگاه</span>
            <span className="block text-xs text-[var(--admin-text-muted)]">با خاموش کردن، فایل‌ها و لینک حفظ می‌شوند و فقط بنر پنهان می‌شود.</span>
          </span>
          <span className="relative inline-flex shrink-0">
            <input type="checkbox" role="switch" className="peer sr-only" checked={form.enabled} onChange={(e) => change("enabled", e.target.checked)} />
            <span className="h-6 w-11 rounded-full bg-gray-300 transition-colors peer-checked:bg-[var(--color-primary)] peer-focus-visible:ring-4 peer-focus-visible:ring-[var(--color-primary)]/20" />
            <span className="absolute right-0.5 top-0.5 size-5 rounded-full bg-white shadow transition-transform peer-checked:-translate-x-5" />
          </span>
        </label>

        <Preview form={form} />

        <section className={`${card} p-5`}>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-bold text-[var(--admin-text)]">فایل‌های بنر</p>
            <div className="flex flex-wrap gap-1.5">
              {FORMATS.map((f) => <span key={f} className="rounded bg-[var(--admin-bg)] px-2 py-0.5 text-[10px] font-bold text-[var(--admin-text-muted)]">{f}</span>)}
            </div>
          </div>
          <div className="grid gap-6 md:grid-cols-2">
            <MediaField icon={FiMonitor} title="دسکتاپ و تبلت" size="1920×90" hint="تصویر و GIF تا ۵ مگ، ویدیو تا ۱۵ مگ"
              value={form.image} onChange={(v) => change("image", v)} onBusy={setBusyFor("image")} disabled={!editable || saving} />
            <MediaField icon={FiSmartphone} title="موبایل (اختیاری)" size="1080×180" hint="خالی بماند، همان فایل دسکتاپ نمایش داده می‌شود"
              value={form.mobileImage} onChange={(v) => change("mobileImage", v)} onBusy={setBusyFor("mobileImage")} disabled={!editable || saving} />
          </div>
          <p className="mt-5 flex items-start gap-2 rounded-[var(--admin-radius)] bg-[var(--admin-bg)] px-3 py-2.5 text-xs leading-6 text-[var(--admin-text-muted)]">
            <FiFilm className="mt-1 shrink-0" />
            ویدیو بی‌صدا و تکرارشونده پخش می‌شود. برای بارگذاری سریع، ویدیو را کوتاه (چند ثانیه) و کم‌حجم نگه دارید. فایل همیشه کامل و بدون برش نمایش داده می‌شود و ارتفاع بنر از نسبت خود فایل می‌آید.
          </p>
        </section>

        <section className={`${card} p-5`}>
          <label htmlFor="banner-href" className="mb-1 flex items-center gap-2 text-sm font-bold text-[var(--admin-text)]">
            <FiLink size={15} /> لینک بنر <span className="text-xs font-normal text-[var(--admin-text-muted)]">(اختیاری)</span>
          </label>
          <p className="mb-3 text-xs text-[var(--admin-text-muted)]">اگر خالی بماند، بنر فقط نمایش داده می‌شود و قابل کلیک نیست.</p>
          <div className="relative">
            {/* inline direction: globals.css sets `* { direction: rtl }`, which beats dir="ltr" */}
            <input id="banner-href" dir="ltr" style={{ direction: "ltr" }} type="text" maxLength={2000} placeholder="/products   ·   https://example.com/sale"
              aria-invalid={Boolean(hrefError)}
              className={`w-full rounded-[var(--admin-radius)] border bg-white py-2.5 pe-3 ps-9 text-left text-sm outline-none transition focus:ring-4 ${hrefError ? "border-[var(--admin-danger)] focus:ring-red-100" : "border-[var(--admin-border-strong)] focus:border-[var(--color-primary)] focus:ring-[var(--color-primary)]/10"}`}
              value={form.href} onChange={(e) => change("href", e.target.value)} />
            {form.href && (
              <button type="button" aria-label="پاک کردن لینک" onClick={() => change("href", "")}
                className="absolute left-2 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-full text-[var(--admin-text-muted)] hover:bg-gray-100">
                <FiX size={14} />
              </button>
            )}
          </div>
          {hrefError && <p className="mt-2 text-xs font-bold text-[var(--admin-danger)]">{hrefError}</p>}
        </section>
      </fieldset>

      {editable && (
        <div className="sticky bottom-4 z-20">
          <div className={`${card} flex flex-wrap items-center justify-between gap-3 px-5 py-3 shadow-[var(--admin-shadow-lg)]`}>
            <p role="status" className={`flex items-center gap-2 text-sm ${notice?.type === "error" ? "font-bold text-[var(--admin-danger)]" : notice ? "font-bold text-[var(--admin-success)]" : "text-[var(--admin-text-muted)]"}`}>
              {notice ? (<>{notice.type === "success" && <FiCheckCircle />} {notice.text}</>)
                : uploading ? "صبر کنید تا بارگذاری تمام شود…"
                : dirty ? (<><span className="size-2 rounded-full bg-[var(--admin-warning)]" /> تغییرات ذخیره‌نشده دارید</>)
                : "همه‌ی تغییرات ذخیره شده است"}
            </p>
            <div className="flex gap-2">
              <button type="button" disabled={!dirty || saving || uploading} onClick={() => { setForm(saved); setNotice(null); }}
                className="flex items-center gap-1.5 rounded-[var(--admin-radius)] border border-[var(--admin-border)] px-4 py-2 text-sm font-bold text-[var(--admin-text)] transition-colors hover:bg-[var(--admin-bg)] disabled:opacity-40">
                <FiRotateCcw size={14} /> بازگردانی
              </button>
              <button type="submit" disabled={!dirty || saving || uploading || Boolean(hrefError)}
                className="flex items-center gap-1.5 rounded-[var(--admin-radius)] bg-[var(--color-primary)] px-5 py-2 text-sm font-bold text-white transition-all hover:opacity-90 disabled:opacity-40">
                {saving ? <FiLoader className="animate-spin" size={14} /> : <FiSave size={14} />}
                {saving ? "در حال ذخیره…" : "ذخیره و انتشار"}
              </button>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}
