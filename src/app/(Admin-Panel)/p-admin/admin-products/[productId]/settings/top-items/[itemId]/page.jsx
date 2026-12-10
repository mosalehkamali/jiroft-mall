import TopItemModalEditor from "@/components/admin/productSettings/TopItemModalEditor";
import { readReturnTo, withReturnTo } from "@/lib/adminReturnTo";

export const metadata = { title: "محتوای مودال آیتم | پنل مدیریت" };

export default async function TopItemModalPage({ params, searchParams }) {
  const { productId, itemId } = await params;
  const { from } = await searchParams;
  const backHref = readReturnTo(from, `/p-admin/admin-products/${productId}/settings`);
  return (
    <TopItemModalEditor
      productId={productId}
      itemId={itemId}
      backHref={backHref}
      previewHref={withReturnTo(`/p-admin/admin-products/${productId}/settings/top-items/${itemId}/preview`, backHref)}
    />
  );
}
