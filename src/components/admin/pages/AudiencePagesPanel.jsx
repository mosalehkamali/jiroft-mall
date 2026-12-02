"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FiEdit3, FiExternalLink, FiEye, FiPlus, FiUsers } from "react-icons/fi";
import { AUDIENCE_PAGES } from "base/utils/targetAudience";
import { BROCHURE_OWNERS } from "@/lib/brochureOwners";
import { brochureStatusOf } from "@/lib/brandBrochure";
import { useAdminPermissions } from "@/components/admin/AdminPermissionProvider";

const config = BROCHURE_OWNERS.audience;
const STATUS = {
  published: { label: "بروشور منتشرشده", className: "bg-green-50 text-green-700", note: "صفحه بروشور را نشان می‌دهد." },
  draft: { label: "بروشور پیش‌نویس", className: "bg-amber-50 text-amber-700", note: "صفحه هنوز لیست محصولات را نشان می‌دهد." },
  none: { label: "بدون بروشور", className: "bg-gray-100 text-gray-600", note: "صفحه لیست محصولات همین مخاطب را نشان می‌دهد." },
};

/**
 * تبِ «صفحات مخاطب» در صفحات سایت: یک کارت برای هر صفحه‌ی ثابتِ مخاطب
 * (AUDIENCE_PAGES) با وضعیتِ بروشورش و ورود به همان ویرایشگرِ بروشورِ برند و ورزش.
 */
export default function AudiencePagesPanel() {
  // تب خودش با همین کلید گیت است؛ این گیتِ دوم جلوی درخواستِ بی‌مجوز به API را می‌گیرد.
  const { can } = useAdminPermissions();
  const canEdit = can("audiencePages.edit");
  // undefined = در حال بارگذاری، null = بدونِ بروشور
  const [statuses, setStatuses] = useState({});

  useEffect(() => {
    if (!canEdit) return;
    AUDIENCE_PAGES.forEach(({ slug }) => {
      fetch(config.api(slug))
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => setStatuses((prev) => ({ ...prev, [slug]: brochureStatusOf(data?.brochure) })))
        .catch(() => setStatuses((prev) => ({ ...prev, [slug]: null })));
    });
  }, [canEdit]);

  if (!canEdit) return null;

  return (
    <div className="grid max-w-4xl gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {AUDIENCE_PAGES.map(({ slug, audience }) => {
        const loaded = slug in statuses;
        const status = statuses[slug];
        const state = STATUS[status] || STATUS.none;
        return (
          <section key={slug} aria-labelledby={`audience-${slug}`} className="a-card space-y-3 p-5">
            <div className="flex items-start gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-[6px] bg-[var(--color-primary-soft)] text-[var(--color-primary)]">
                <FiUsers aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 id={`audience-${slug}`} className="text-sm font-extrabold" style={{ color: "var(--admin-text)" }}>
                  صفحه محصولات {audience}
                </h2>
                <p className="mt-0.5 text-[11px] text-gray-400" dir="ltr">{config.publicPath(slug)}</p>
              </div>
            </div>
            <p className="flex flex-wrap items-center gap-2 text-[11px] leading-6 text-gray-500">
              {loaded ? (
                <span className={`rounded-[6px] px-2 py-0.5 font-bold ${state.className}`}>{state.label}</span>
              ) : (
                <span className="rounded-[6px] bg-gray-100 px-2 py-0.5 font-bold text-gray-400">…</span>
              )}
              {loaded ? state.note : null}
            </p>
            <div className="flex flex-wrap gap-2">
              <Link
                href={config.editor(slug)}
                className="inline-flex items-center gap-1.5 rounded-[6px] bg-black px-3 py-2 text-xs font-bold text-white transition hover:-translate-y-0.5"
              >
                {status ? <><FiEdit3 aria-hidden="true" />ویرایش بروشور</> : <><FiPlus aria-hidden="true" />ساخت بروشور</>}
              </Link>
              {status ? (
                <a
                  href={config.preview(slug)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-[6px] border border-gray-200 bg-white px-3 py-2 text-xs font-bold text-gray-700 transition hover:border-[var(--color-primary)] hover:text-[var(--color-primary)]"
                >
                  <FiEye aria-hidden="true" />پیش‌نمایش
                </a>
              ) : null}
              <a
                href={config.publicPath(slug)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-[6px] border border-gray-200 bg-white px-3 py-2 text-xs font-bold text-gray-700 transition hover:border-[var(--color-primary)] hover:text-[var(--color-primary)]"
              >
                <FiExternalLink aria-hidden="true" />مشاهده صفحه
              </a>
            </div>
          </section>
        );
      })}
    </div>
  );
}
