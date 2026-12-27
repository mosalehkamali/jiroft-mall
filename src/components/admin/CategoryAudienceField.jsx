"use client";

import { isFeatureEnabled } from "@/lib/features";
import { TARGET_AUDIENCE_FILTER_VALUES } from "base/utils/targetAudience";

/**
 * محصولاتِ این دسته در صفحه‌ی کدام مخاطب‌ها (/audience/…) دیده شوند.
 * تیک = نمایش؛ مقدارِ ذخیره‌شده برعکس است (hiddenAudiences) تا دسته‌ی بدونِ
 * تنظیم در همه‌ی صفحه‌ها بماند.
 */
export default function CategoryAudienceField({ value = [], onChange }) {
  if (!isFeatureEnabled("targetAudience")) return null;

  const toggle = (audience) =>
    onChange(value.includes(audience)
      ? value.filter((item) => item !== audience)
      : [...value, audience]);

  return (
    <fieldset className="rounded-xl border border-neutral-200 bg-neutral-50/60 p-4">
      <legend className="px-2 text-sm font-bold text-neutral-800">
        نمایش در صفحه‌های مخاطب
      </legend>
      <p className="mb-3 text-xs leading-6 text-neutral-500">
        تیک هر مخاطب را بردارید تا محصولات این دسته و زیردسته‌هایش در صفحه‌ی آن مخاطب
        نشان داده نشوند. صفحه‌ی خود دسته، «همه محصولات» و جستجو تغییری نمی‌کنند.
      </p>
      <div className="grid gap-2 sm:grid-cols-3">
        {TARGET_AUDIENCE_FILTER_VALUES.map((audience) => (
          <label
            key={audience}
            className="flex cursor-pointer items-center gap-3 rounded-lg border border-neutral-200 bg-white px-3 py-2.5 text-sm font-medium text-neutral-700 transition-colors hover:border-neutral-300"
          >
            <input
              type="checkbox"
              checked={!value.includes(audience)}
              onChange={() => toggle(audience)}
              className="h-4 w-4 accent-[var(--color-primary)]"
            />
            صفحه‌ی {audience}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
