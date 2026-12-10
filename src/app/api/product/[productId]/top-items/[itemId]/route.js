/**
 * محتوای مودالِ یک «آیتمِ بالای صفحه» — همان قراردادِ مینی‌مقاله‌ی سری:
 * GET بلوک‌ها را می‌دهد، PUT { blocks } جایشان می‌گذارد (sanitizeArticleBlocks).
 * فقط بلوک‌های همین آیتم نوشته می‌شوند؛ باقیِ آیتم و آیتم‌های دیگر دست نمی‌خورند.
 */
import "base/models/registerModels";
import mongoose from "mongoose";
import { NextResponse } from "next/server";
import connectToDB from "base/configs/db";
import Product from "base/models/Product";
import { apiError, handleApiError } from "@/lib/apiError";
import requireAdminPermission from "@/lib/requireAdminPermission";
import { revalidateContent } from "@/lib/revalidate";
import { sanitizeArticleBlocks } from "@/lib/articleValidation";

const plain = (value) => JSON.parse(JSON.stringify(value ?? null));

async function load(params, { lean }) {
  const { productId, itemId } = await params;
  if (!mongoose.isValidObjectId(productId)) return { error: apiError("شناسه‌ی محصول نامعتبر است", 400) };
  await connectToDB();
  const query = Product.findById(productId).select("+topItems name slug");
  const product = lean ? await query.lean() : await query;
  if (!product) return { error: apiError("محصول پیدا نشد", 404) };
  const index = (product.topItems || []).findIndex((item) => item.id === itemId);
  if (index < 0) return { error: apiError("این آیتم پیدا نشد؛ شاید حذف شده یا هنوز ذخیره نشده است", 404) };
  return { product, index, item: product.topItems[index] };
}

export async function GET(req, { params }) {
  const { denied } = await requireAdminPermission("products.edit");
  if (denied) return denied;

  try {
    const { product, item, error } = await load(params, { lean: true });
    if (error) return error;
    return NextResponse.json({
      product: { _id: String(product._id), name: product.name, slug: product.slug },
      item: { id: item.id, title: item.title, modalTitle: item.modalTitle || "", action: item.action },
      blocks: plain(item.blocks || []),
    });
  } catch (error) {
    return handleApiError(error, "خطا در دریافت محتوای مودال");
  }
}

export async function PUT(req, { params }) {
  const { denied } = await requireAdminPermission("products.edit");
  if (denied) return denied;

  try {
    const body = await req.json().catch(() => null);
    if (!body || body.blocks === undefined) return apiError("بلوک‌ها ارسال نشده‌اند", 400);

    const errors = {};
    const blocks = sanitizeArticleBlocks(body.blocks, errors);
    if (Object.keys(errors).length) return apiError("محتوای مودال معتبر نیست", 400, { fieldErrors: errors });

    const { product, index, error } = await load(params, { lean: false });
    if (error) return error;

    product.topItems[index].blocks = blocks;
    product.markModified("topItems");
    await product.save();
    revalidateContent(["products"]);

    return NextResponse.json({ message: "محتوای مودال ذخیره شد", blocks: plain(product.topItems[index].blocks) });
  } catch (error) {
    return handleApiError(error, "خطا در ذخیره محتوای مودال");
  }
}
