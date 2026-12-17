const host = "https://gateway.zibal.ir";
const merchant = () => process.env.ZIBAL_MERCHANT_ID?.trim() || "";

export function zibalConfigured() {
  const id = merchant();
  return !!id && !(process.env.NODE_ENV === "production" && id.toLowerCase() === "zibal");
}

export class GatewayError extends Error {
  constructor(message, code = null) {
    super(message);
    this.name = "GatewayError";
    this.code = code;
  }
}

async function call(path, body) {
  if (!zibalConfigured()) throw new GatewayError("درگاه پرداخت تنظیم نشده است");
  let res;
  try {
    res = await fetch(`${host}/v1/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ merchant: merchant(), ...body }),
      signal: AbortSignal.timeout(15000),
      cache: "no-store",
      redirect: "error",
    });
  } catch (err) {
    throw new GatewayError(`ارتباط با درگاه پرداخت برقرار نشد (${err?.name === "TimeoutError" ? "پایان مهلت" : "خطای شبکه"})`);
  }
  const data = await res.json().catch(() => null);
  if (!res.ok || !Number.isInteger(data?.result)) throw new GatewayError("پاسخ نامعتبر از زیبال");
  return data;
}

function rial(toman) {
  const amount = Math.round(toman * 10);
  if (!Number.isSafeInteger(amount) || amount <= 0) throw new GatewayError("مبلغ پرداخت نامعتبر است");
  return amount;
}

export async function requestPayment({ amountToman, orderId, callbackUrl, description, mobile }) {
  const { result, trackId } = await call("request", {
    amount: rial(amountToman), orderId: String(orderId), callbackUrl, description,
    ...(mobile ? { mobile } : {}),
  });
  if (result !== 100 || !Number.isSafeInteger(trackId) || trackId <= 0) {
    throw new GatewayError("زیبال درخواست پرداخت را نپذیرفت", result);
  }
  return { authority: String(trackId), url: `${host}/start/${trackId}` };
}

export async function verifyPayment({ amountToman, authority, orderId }) {
  const trackId = Number(authority);
  if (!Number.isSafeInteger(trackId) || trackId <= 0) throw new GatewayError("شناسه پرداخت نامعتبر است");
  let data = await call("verify", { trackId });
  // A previous verify may have succeeded before the connection was lost.
  if (data.result === 201) data = await call("inquiry", { trackId });
  if (data.result === 202) return { ok: false, code: data.result };
  if (data.result !== 100 || data.status !== 1 || Number(data.amount) !== rial(amountToman)
      || String(data.orderId) !== String(orderId) || (data.trackId != null && Number(data.trackId) !== trackId)) {
    throw new GatewayError("تأیید پرداخت زیبال نیاز به بررسی دارد", data.result);
  }
  return { ok: true, code: data.result, refId: String(data.refNumber ?? trackId) };
}
