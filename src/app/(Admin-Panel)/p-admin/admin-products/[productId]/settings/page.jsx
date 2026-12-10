import ProductSettings from "@/components/admin/productSettings/ProductSettings";
import { readReturnTo } from "@/lib/adminReturnTo";

export const metadata = { title: "تنظیمات محصول | پنل مدیریت" };

export default async function ProductSettingsPage({ params, searchParams }) {
  const { productId } = await params;
  const { from } = await searchParams;
  return <ProductSettings productId={productId} backHref={readReturnTo(from, "/p-admin/admin-products")} />;
}
