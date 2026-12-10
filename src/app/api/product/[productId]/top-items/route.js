/**
 * «آیتم‌های بالای صفحه»ی محصول (تنظیماتِ محصول).
 *
 * GET → { product, items } — هر آیتم بدونِ بلوک‌های مودال، با `blockCount`.
 * PUT { items } → فهرست را جایگزین می‌کند. بلوک‌های مودال از این مسیر نوشته
 * نمی‌شوند: برای هر آیتمی که می‌ماند از داده‌ی ذخیره‌شده برداشته می‌شوند
 * (sanitizeTopItems → existing)، پس ذخیره‌ی فهرست هرگز محتوای مودالی را پاک
 * نمی‌کند. محتوای مودال صفحه و مسیرِ خودش را دارد: ./[itemId]/route.js
 */
import "base/models/registerModels";
import mongoose from "mongoose";
import { NextResponse } from "next/server";
import connectToDB from "base/configs/db";
import Product from "base/models/Product";
import { apiError, handleApiError } from "@/lib/apiError";
import requireAdminPermission from "@/lib/requireAdminPermission";
import { revalidateContent } from "@/lib/revalidate";
import { adminTopItems, sanitizeTopItems } from "@/lib/productTopItems";

const plain = (value) => JSON.parse(JSON.stringify(value ?? null));

export async function GET(req, { params }) {
  const { denied } = await requireAdminPermission("products.edit");
  if (denied) return denied;

  try {
    const { productId } = await params;
    if (!mongoose.isValidObjectId(productId)) return apiError("شناسه‌ی محصول نامعتبر است", 400);
    await connectToDB();
    const product = await Product.findById(productId).select("+topItems name slug isActive").lean();
    if (!product) return apiError("محصول پیدا نشد", 404);

    return NextResponse.json({
      product: { _id: String(product._id), name: product.name, slug: product.slug, isActive: product.isActive },
      items: plain(adminTopItems(product.topItems)),
    });
  } catch (error) {
    return handleApiError(error, "خطا در دریافت تنظیمات محصول");
  }
}

export async function PUT(req, { params }) {
  const { denied } = await requireAdminPermission("products.edit");
  if (denied) return denied;

  try {
    const { productId } = await params;
    if (!mongoose.isValidObjectId(productId)) return apiError("شناسه‌ی محصول نامعتبر است", 400);
    const body = await req.json().catch(() => null);
    if (!body || !Array.isArray(body.items)) return apiError("فهرست آیتم‌ها ارسال نشده است", 400);

    await connectToDB();
    const product = await Product.findById(productId).select("+topItems");
    if (!product) return apiError("محصول پیدا نشد", 404);

    const { items, errors } = sanitizeTopItems(body.items, { existing: plain(product.topItems) });
    if (Object.keys(errors).length) {
      return apiError("برخی آیتم‌ها کامل یا معتبر نیستند", 400, { fieldErrors: errors });
    }

    product.topItems = items;
    await product.save();
    revalidateContent(["products"]);

    return NextResponse.json({ message: "آیتم‌های بالای صفحه ذخیره شد", items: adminTopItems(plain(product.topItems)) });
  } catch (error) {
    return handleApiError(error, "خطا در ذخیره تنظیمات محصول");
  }
}
