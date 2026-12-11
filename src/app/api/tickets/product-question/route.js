/**
 * src/app/api/tickets/product-question/route.js
 *
 * POST → «سوالی دارید؟» صفحه‌ی محصول. بدون حساب هم کار می‌کند:
 * با توکنِ معتبر تیکت به حساب کاربر ثبت می‌شود، وگرنه نام و موبایل الزامی است.
 * (زیر /api/tickets است، پس با خاموش‌بودن features.tickets، middleware آن را 404 می‌کند.)
 */

import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import connectToDB from "base/configs/db";
import { verifyToken } from "base/utils/auth";
import "base/models/registerModels";
import {
  createProductQuestionTicket,
  ProductQuestionError,
} from "base/services/productQuestion.service";

export const runtime = "nodejs";

async function getOptionalUserId() {
  try {
    const token = (await cookies()).get("accessToken")?.value;
    return token ? verifyToken(token)?.userId || null : null;
  } catch {
    return null;
  }
}

export async function POST(req) {
  let payload;
  try {
    payload = await req.json();
  } catch {
    return NextResponse.json({ message: "درخواست نامعتبر است" }, { status: 400 });
  }

  try {
    await connectToDB();
    const { ticketId } = await createProductQuestionTicket({
      userId: await getOptionalUserId(),
      productId: payload?.productId,
      fullName: payload?.fullName,
      phone: payload?.phone,
      question: payload?.question,
      sourceUrl: payload?.sourceUrl,
    });
    return NextResponse.json({ ticket: { _id: ticketId } }, { status: 201 });
  } catch (error) {
    if (error instanceof ProductQuestionError) {
      return NextResponse.json({ message: error.message, ...error.extra }, { status: error.status });
    }
    console.error("[POST Product Question Error]:", error);
    return NextResponse.json(
      { message: "خطای داخلی سرور در ثبت سوال" },
      { status: 500 },
    );
  }
}
