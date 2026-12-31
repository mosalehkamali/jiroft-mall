import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import connectToDB from "base/configs/db";
import { storeMedia, uploadExtension } from "@/lib/mediaStorage";

import { verifyToken } from "base/utils/auth";
import { TOP_BANNER_FOLDER, topBannerExtraUploadKind } from "@/lib/topBanner";
import { SLIDE_MEDIA_FOLDER } from "@/lib/slideImage";
import { VIDEO_MAX_BYTES, isVideoFile } from "@/lib/mediaVideo";

export const runtime = "nodejs";

// Customers also upload receipts, ticket attachments and review photos.
async function getUserFromToken() {
  const cookieStore = await cookies();
  const token = cookieStore.get("accessToken")?.value;
  if (!token) return null;
  return verifyToken(token) || null;
}


// فرمت‌های مجاز: تصاویر + PDF
const ALLOWED_MIME = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/svg+xml",
  "application/pdf",
];
const MAX_SIZE = 5 * 1024 * 1024; // ۵ مگابایت

export async function POST(req) {
  const user = await getUserFromToken();
  if (!user) {
    return NextResponse.json({ error: "برای بارگذاری فایل باید وارد حساب خود شوید" }, { status: 401 });
  }

  // Bodies over the proxy limit (next.config.mjs) arrive cut off and fail to parse; refuse them cleanly first.
  if (Number(req.headers.get("content-length")) > VIDEO_MAX_BYTES + 512 * 1024) {
    return NextResponse.json({ error: "حجم فایل نباید بیشتر از ۱۵ مگابایت باشد" }, { status: 413 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    const folderInput = formData.get("folder");

    if (!file || typeof file === "string") {
      return NextResponse.json(
        { error: "فایلی ارسال نشده است" },
        { status: 400 }
      );
    }

    // اعتبارسنجی نوع فایل (هم تصویر و هم PDF). برخی مرورگرها type را خالی می‌فرستند،
    // در این حالت به پسوند نام فایل اتکا می‌کنیم.
    // Two folders take more than images: the top banner (GIF + short MP4/WebM videos)
    // and hero slides (MP4/WebM videos).
    const extraKind =
      folderInput === TOP_BANNER_FOLDER ? topBannerExtraUploadKind(file)
      : folderInput === SLIDE_MEDIA_FOLDER && isVideoFile(file) ? "video"
      : null;
    const isAllowedType =
      ALLOWED_MIME.includes(file.type) ||
      /\.(jpe?g|png|webp|avif|svg|pdf)$/i.test(file.name || "") ||
      Boolean(extraKind);
    if (!isAllowedType) {
      return NextResponse.json(
        { error: "فرمت فایل نامعتبر است. فقط تصویر (JPG/PNG/WebP/AVIF/SVG) یا PDF مجاز است" },
        { status: 415 }
      );
    }

    const maxSize = extraKind === "video" ? VIDEO_MAX_BYTES : MAX_SIZE;
    if (file.size > maxSize) {
      return NextResponse.json(
        { error: `حجم فایل نباید بیشتر از ${extraKind === "video" ? "۱۵" : "۵"} مگابایت باشد` },
        { status: 413 }
      );
    }

    // فولدر پیش‌فرض
    let folder = "product";

    if (folderInput && typeof folderInput === "string") {
      // فقط اجازه حروف، عدد، اسلش و dash
      const sanitized = folderInput.replace(/[^a-zA-Z0-9/_-]/g, "");
      if (sanitized.trim() !== "") {
        folder = sanitized;
      }
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const ext = uploadExtension(file);
    if (!ext || (["webm", "mp4"].includes(ext) && extraKind !== "video") ||
        (ext === "gif" && extraKind !== "gif") || !buffer.length || (ext === "pdf" && buffer.toString("ascii", 0, 5) !== "%PDF-"))
      return NextResponse.json({ error: "فایل نامعتبر است" }, { status: 415 });
    const { connection } = await connectToDB();
    const result = await storeMedia(connection.db, buffer, file.name, ext, { folder, uploader: String(user.userId) });
    return NextResponse.json({ ...result, folder });
  } catch (error) {
    // جزئیاتِ خام (پیامِ SDK، کلید، مسیر) فقط در لاگِ سرور می‌ماند و به کلاینت
    // درز نمی‌کند — همان قراردادی که src/lib/apiError.js در بقیهٔ روت‌ها دارد.
    console.error("UPLOAD ERROR:", error);
    if (error?.status === 503) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    return NextResponse.json(
      { error: "خطا در آپلود فایل؛ لطفاً دوباره تلاش کنید" },
      { status: 500 }
    );
  }
}
