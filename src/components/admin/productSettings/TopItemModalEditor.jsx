"use client";

import { useState } from "react";
import { FiLayers } from "react-icons/fi";
import BlockDocumentEditor from "@/components/admin/articles/BlockDocumentEditor";

/**
 * محتوای مودالِ یک «آیتمِ بالای صفحه»ی محصول — همان BlockDocumentEditorِ
 * بروشور و مینی‌مقاله‌ها (همان بلوک‌ها، نوارِ شناور و پیش‌نمایشِ قابلِ ویرایش).
 */
export default function TopItemModalEditor({ productId, itemId, backHref, previewHref }) {
  const [info, setInfo] = useState(null);

  return (
    <BlockDocumentEditor
      endpoint={`/api/product/${productId}/top-items/${itemId}`}
      title={`محتوای مودال${info?.item ? ` «${info.item.modalTitle || info.item.title}»` : ""}`}
      subtitle={info?.product ? `محصول ${info.product.name} — با کلیک روی این آیتمِ بالای صفحه باز می‌شود` : "محتوای مودالِ آیتمِ بالای صفحه"}
      icon={<FiLayers />}
      backHref={backHref}
      backLabel="بازگشت به تنظیمات محصول"
      previewHref={previewHref}
      parse={(data) => {
        setInfo({ product: data?.product || null, item: data?.item || null });
        return { blocks: { blocks: Array.isArray(data?.blocks) ? data.blocks : [] }, meta: null };
      }}
      missingMessage="بارگذاری محتوای مودال انجام نشد"
    />
  );
}
