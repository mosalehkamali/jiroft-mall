"use client";

import useSWR from "swr";
import { FiUsers } from "react-icons/fi";
import AdminLoader from "@/components/admin/AdminLoader";
import LookbookEditor from "@/components/admin/home/LookbookEditor";
import { useAdminPermissions } from "@/components/admin/AdminPermissionProvider";

export default function LookbookPage() {
  const { can } = useAdminPermissions();
  const { data, error, isLoading, mutate } = useSWR("/api/admin/home-lookbook", { revalidateOnFocus: false });

  const save = async (slides) => {
    const res = await fetch("/api/admin/home-lookbook", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slides }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.error || "خطا در ذخیره");
    await mutate(body, { revalidate: false });
    return body.slides;
  };

  return (
    <div dir="rtl">
      <div className="mb-6">
        <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
          <FiUsers style={{ color: "var(--color-secondary)" }} />
          استند استایل‌ها
        </h1>
        <p className="text-xs font-bold text-gray-400 mt-0.5">
          استایل‌های روی استندِ چرخانِ زیرِ اسلایدرِ اصلی، و تولتیپِ محصولاتِ تنِ هر مدل
        </p>
      </div>

      {isLoading ? (
        <AdminLoader />
      ) : error ? (
        <div className="bg-white rounded-2xl border-2 border-dashed border-red-200 py-16 text-center text-sm font-bold text-red-400">
          خطا در بارگذاری اطلاعات — صفحه را تازه‌سازی کنید
        </div>
      ) : (
        <LookbookEditor initialSlides={data?.slides || []} canEdit={can("homeProductSliders.edit")} onSave={save} />
      )}
    </div>
  );
}
