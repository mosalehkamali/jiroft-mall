import ProductCreateForm from "@/components/admin/ProductCreateForm";
import ProductCreateFlow from "@/components/admin/ProductCreateFlow";
import { isFeatureEnabled } from "@/lib/features";

// «افزودن محصول» در صفحه‌ی دسته همان فرمِ ساختِ محصول است، با دسته‌ی ازپیش‌انتخاب‌شده.
// ساخت با پرامپتِ AI فقط با قابلیتِ aiProductDraft و به‌صراحت (?mode=ai) باز می‌شود.
export default async function Page({ params, searchParams }) {
  const { categoryId } = await params;
  const { mode } = await searchParams;

  if (mode === "ai" && isFeatureEnabled("aiProductDraft")) {
    return (
      <div className="flex justify-center">
        <ProductCreateFlow categoryId={categoryId} />
      </div>
    );
  }

  return <ProductCreateForm categoryId={categoryId} />;
}
