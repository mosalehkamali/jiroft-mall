'use client';

/**
 * «بارگذاری از محصول دیگر» — بالای فرمِ ساختِ محصول.
 *
 * فقط جست‌وجو و انتخاب اینجاست؛ خواندنِ کاملِ محصول و پرکردنِ فرم با
 * ProductCreateForm است (src/lib/productFormCopy.mjs).
 */

import { useEffect, useState } from 'react';
import useSWR from 'swr';
import Image from 'next/image';
import { Copy, Search, ImageOff, Loader2, ExternalLink } from 'lucide-react';
import { getCategoryLabel } from 'base/utils/categoryLabel';

export default function ProductCopyPicker({ onPick, loadingId, loadedFrom }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');

  useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim()), 300);
    return () => clearTimeout(t);
  }, [query]);

  const params = new URLSearchParams({ isAdmin: 'true', page: '1', limit: '8' });
  if (debounced) params.set('search', debounced);
  const { data, isLoading, error } = useSWR(open ? `/api/product?${params}` : null, {
    keepPreviousData: true,
  });
  const products = data?.products || [];

  const pick = async (product) => {
    if (await onPick(product)) {
      setOpen(false);
      setQuery('');
    }
  };

  return (
    <div className="rounded-lg border border-dashed border-[var(--color-primary)]/40 bg-[var(--color-primary)]/5 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="font-bold text-gray-800 flex items-center gap-2">
            <Copy size={16} className="text-[var(--color-primary)]" />
            بارگذاری از محصول دیگر
          </p>
          <p className="text-xs text-gray-500 mt-1">
            همه‌ی فیلدها از محصولِ انتخابی پر می‌شوند؛ فقط نام و تصاویر را خودتان وارد کنید.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="px-4 py-2 text-sm font-bold rounded-lg text-white bg-[var(--color-primary)] hover:opacity-90 transition-opacity"
        >
          {open ? 'بستن' : 'انتخاب محصول'}
        </button>
      </div>

      {loadedFrom && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
          <span>بارگذاری‌شده از «{loadedFrom.name}»</span>
          <a
            href={`/p-admin/admin-products/edit/${loadedFrom._id}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 underline underline-offset-4"
          >
            مشاهده <ExternalLink size={12} />
          </a>
          <span className="w-full font-normal text-emerald-700">
            نام و تصاویر را وارد کنید، باقی فیلدها را در صورت نیاز ویرایش کنید.
          </span>
        </div>
      )}

      {open && (
        <div className="mt-4 space-y-3">
          <div className="relative">
            <Search size={14} className="absolute top-1/2 -translate-y-1/2 right-3 text-gray-400 pointer-events-none" />
            <input
              type="search"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              // داخلِ <form> ساختِ محصول است: Enter نباید فرم را ثبت کند
              onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
              placeholder="جست‌وجوی نام، کد کالا یا برند…"
              className="w-full border-2 border-gray-200 rounded-[var(--radius)] bg-white py-2.5 pr-9 pl-3 text-sm focus:outline-none focus:border-[var(--color-primary)]"
            />
          </div>

          <div className="rounded-lg border bg-white divide-y max-h-96 overflow-y-auto">
            {isLoading && !products.length && (
              <p className="p-4 text-xs font-bold text-gray-400">در حال جست‌وجو…</p>
            )}
            {error && <p className="p-4 text-xs font-bold text-red-500">خطا در دریافت محصولات</p>}
            {!isLoading && !error && !products.length && (
              <p className="p-4 text-xs font-bold text-gray-400">محصولی یافت نشد</p>
            )}

            {products.map((p) => {
              const busy = loadingId === p._id;
              return (
                <button
                  key={p._id}
                  type="button"
                  disabled={Boolean(loadingId)}
                  onClick={() => pick(p)}
                  className="w-full flex items-center gap-3 p-3 text-right hover:bg-gray-50 disabled:opacity-60 transition-colors"
                >
                  <span className="relative w-12 h-12 shrink-0 rounded border bg-gray-50 overflow-hidden flex items-center justify-center">
                    {p.mainImage ? (
                      <Image src={p.mainImage} alt="" fill sizes="48px" className="object-contain" />
                    ) : (
                      <ImageOff size={16} className="text-gray-300" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold text-gray-800 truncate">{p.name}</span>
                    <span className="block text-[11px] text-gray-500 truncate">
                      {[p.brand?.name, p.category && getCategoryLabel(p.category), p.sku]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </span>
                  {p.isActive === false && (
                    <span className="text-[10px] font-bold text-gray-500 bg-gray-100 rounded-full px-2 py-0.5 shrink-0">
                      پیش‌نویس
                    </span>
                  )}
                  <span className="text-xs font-bold text-[var(--color-primary)] shrink-0 inline-flex items-center gap-1">
                    {busy ? <Loader2 size={14} className="animate-spin" /> : 'بارگذاری'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
