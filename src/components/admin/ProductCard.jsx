'use client';

import { getCategoryLabel } from "base/utils/categoryLabel";
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { FaEdit, FaTrash, FaImage, FaCog } from 'react-icons/fa';
import { useAdminPermissions } from '@/components/admin/AdminPermissionProvider';
import ProductName from '@/components/common/ProductName';
import { isFeatureEnabled } from '@/lib/features';
import { withReturnTo } from '@/lib/adminReturnTo';
import storeConfig from 'base/store.config';

const DEPARTMENTS_ON = isFeatureEnabled('departments');

/**
 * کارت محصول (پنل ادمین) — نسخهٔ فاز ۱
 * دقیقاً هم‌فرم کارت محصولِ سایت (components/modules/cart/ProductCard.js) با تفاوت‌ها:
 *   • قیمت به یورو (به‌جای تومان)
 *   • ویرایش و تنظیمات لینک‌اند (باز شدن در تبِ جدید)؛ حذف یک دکمه است
 *   • نام در یک ردیف: فارسی و انگلیسی کنارِ هم (ProductName)
 *   • روی کارت: دسته‌بندی و ورزش (به‌جای برند)
 * توکن‌ها از admin-scope (پریمری = سبز درباری، رادیوس = ۶ پیکسل)
 *
 * لینکِ ویرایش صفحه‌ی فعلی را در ?from= می‌برد تا پس از ذخیره همین‌جا برگردد.
 */
export default function ProductCard({ product, onDelete }) {
  const { _id, mainImage, name, slug, category, sport, brand, basePrice } = product;

  // گیتِ اکشن‌ها یک‌جا در همین کارتِ مشترک — سه فهرستِ مصرف‌کننده خودشان
  // چیزی اضافه نمی‌کنند و نمی‌توانند از قلم بیندازند.
  const { can } = useAdminPermissions();
  const canEdit = can('products.edit');
  const canDelete = can('products.delete');

  const pathname = usePathname();
  const searchParams = useSearchParams();
  const query = searchParams?.toString();
  const from = query ? `${pathname}?${query}` : pathname;
  const editHref = withReturnTo(`/p-admin/admin-products/edit/${_id}`, from);
  const settingsHref = withReturnTo(`/p-admin/admin-products/${_id}/settings`, from);

  const priceEur = Number(basePrice || 0);
  const formattedEur = priceEur.toLocaleString('en-US', {
    minimumFractionDigits: priceEur % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });

  return (
    <div
      className="group relative bg-white flex flex-col h-full overflow-hidden transition-all duration-500 hover:shadow-[0_20px_40px_color-mix(in_srgb,var(--color-primary)_8%,transparent)] hover:-translate-y-1"
      style={{
        border: '1px solid var(--admin-border)',
        borderRadius: 'var(--admin-radius)',
      }}
    >
      {/* لینک سراسری کارت → صفحهٔ محصول در سایت (مثل کارت محصولِ سایت) */}
      {slug && <Link href={`/products/${slug}`} className="absolute inset-0 z-10" />}

      {/* بج برند (سمت چپ‌بالا) — اختیاری */}
      {brand?.icon && (
        <div className="absolute top-3 left-3 z-20">
          <Image src={brand.icon} alt="brand" width={30} height={30} className="object-contain" />
        </div>
      )}

      {/* تصویر مربعی (contain، پس‌زمینهٔ روشن — مثل کارت سایت) */}
      <div
        className="relative w-full aspect-square overflow-hidden"
        style={{ background: '#fcfcfc' }}
      >
        {mainImage ? (
          <Image
            src={mainImage}
            alt={name || 'product'}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            className="object-contain p-3 transition-all duration-500 group-hover:scale-110"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center gap-2" style={{ color: 'var(--admin-border-strong)' }}>
            <FaImage size={32} />
            <span className="text-xs font-bold">بدون تصویر</span>
          </div>
        )}
      </div>

      {/* نوار متاداده — دسته‌بندی و ورزش (جایگزین سوآچ‌های واریانتِ کارت سایت) */}
      <div
        className="flex items-center justify-between px-4 h-[40px] text-[11px] font-bold border-t"
        style={{ borderColor: 'var(--admin-border)', color: 'var(--admin-text-muted)' }}
      >
        <span className="truncate max-w-[45%]" title={getCategoryLabel(category) || '-'}>
          {getCategoryLabel(category) || 'بدون دسته'}
        </span>
        <span
          className="truncate max-w-[45%] text-left"
          title={(DEPARTMENTS_ON ? sport?.name : brand?.name) || '-'}
          style={{ color: 'var(--color-primary)' }}
        >
          {DEPARTMENTS_ON ? (sport?.name || `بدون ${storeConfig.catalog.departmentLabel}`) : (brand?.name || '')}
        </span>
      </div>

      {/* محتوا — نام (یک ردیف) + قیمت یورو + اکشن‌ها */}
      <div className="p-4 pt-3 flex flex-col items-center text-center flex-1">
        <div className="mb-4 h-[48px] w-full">
          <h3
            className="text-[14px] font-bold leading-6 line-clamp-2"
            style={{ color: 'var(--admin-text)' }}
            title={name || ''}
          >
            {name ? <ProductName name={name} /> : '—'}
          </h3>
        </div>

        {/* قیمت یورو */}
        <div className="mt-auto flex flex-col items-center mb-4" dir="ltr">
          <span
            className="text-[20px] font-black leading-none"
            style={{ color: 'var(--color-primary)' }}
          >
            € {formattedEur}
          </span>
        </div>

        {/* اکشن‌ها — ویرایش (پُر) + تنظیمات + حذف (آیکون). ویرایش و تنظیمات لینک‌اند،
            پس کلیکِ وسط / Ctrl+کلیک آن‌ها را در تبِ جدید باز می‌کند. */}
        {(canEdit || canDelete) && (
        <div className="relative z-20 flex gap-2 w-full">
          {canEdit && (
          <Link
            href={editHref}
            className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 text-xs font-bold transition-all active:scale-95"
            style={{
              borderRadius: 'var(--admin-radius)',
              background: 'var(--color-primary)',
              color: '#fff',
              border: '1px solid var(--color-primary)',
            }}
          >
            <FaEdit size={12} /> ویرایش
          </Link>
          )}
          {canEdit && (
          <Link
            href={settingsHref}
            aria-label="تنظیمات محصول"
            title="تنظیمات محصول"
            className="w-10 h-10 inline-flex items-center justify-center transition-all active:scale-95"
            style={{
              borderRadius: 'var(--admin-radius)',
              background: 'var(--admin-bg)',
              color: 'var(--admin-text)',
              border: '1px solid var(--admin-border)',
            }}
          >
            <FaCog size={13} />
          </Link>
          )}
          {canDelete && (
          <button
            type="button"
            onClick={() => onDelete?.(product)}
            className="w-10 h-10 inline-flex items-center justify-center transition-all active:scale-95"
            style={{
              borderRadius: 'var(--admin-radius)',
              background: '#fbe9ea',
              color: 'var(--admin-danger)',
              border: '1px solid #f2c8ca',
            }}
            title="حذف"
          >
            <FaTrash size={12} />
          </button>
          )}
        </div>
        )}
      </div>
    </div>
  );
}
