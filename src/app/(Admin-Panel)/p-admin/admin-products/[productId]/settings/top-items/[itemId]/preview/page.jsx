import mongoose from "mongoose";
import { notFound } from "next/navigation";
import "base/models/registerModels";
import connectToDB from "base/configs/db";
import Product from "base/models/Product";
import { getAdminContext } from "@/lib/adminContext";
import { canAccessAdminRoute } from "@/lib/permissions";
import { resolveArticleEntities } from "base/services/publicArticle.service";
import MiniArticlePreview from "@/components/admin/articles/MiniArticlePreview";
import { PREVIEW_FRAMES } from "@/lib/previewFrames";
import { withReturnTo } from "@/lib/adminReturnTo";

export const metadata = { title: "پیش‌نمایش مودال آیتم | پنل مدیریت" };

export default async function TopItemModalPreviewPage({ params, searchParams }) {
  const ctx = await getAdminContext();
  const canEdit = canAccessAdminRoute(ctx?.permissions || [], "/p-admin/admin-products/[productId]/settings/top-items/[itemId]");
  if (!canEdit) notFound();
  const { productId, itemId } = await params;
  const { from } = await searchParams;
  if (!mongoose.isValidObjectId(productId)) notFound();

  await connectToDB();
  const product = await Product.findById(productId).select("+topItems name").lean();
  const item = product?.topItems?.find((entry) => entry.id === itemId);
  if (!item) notFound();

  const blocks = item.blocks || [];
  const entities = blocks.length ? await resolveArticleEntities({ blocks }) : null;
  const plain = (value) => JSON.parse(JSON.stringify(value ?? null));

  return (
    <MiniArticlePreview
      title={`پیش‌نمایش مودال «${item.modalTitle || item.title}»`}
      note={`محصول ${product.name} — همان محتوایی که با کلیک روی این آیتم در مودال باز می‌شود.`}
      editHref={withReturnTo(`/p-admin/admin-products/${productId}/settings/top-items/${itemId}`, from || "")}
      blocks={plain(blocks)}
      entities={plain(entities)}
      endpoint={{ url: `/api/product/${productId}/top-items/${itemId}`, method: "PUT", key: "blocks" }}
      frame={PREVIEW_FRAMES.productModal}
    />
  );
}
