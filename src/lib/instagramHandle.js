// آیدی اینستاگرام: «@name»، «name» یا لینک پروفایل را می‌پذیرد و نام کاربری را
// به شکل یکسان (بدون @، حروف کوچک) برمی‌گرداند؛ ورودی نامعتبر → null.
// قواعد اینستاگرام: ۱ تا ۳۰ نویسه از a-z، 0-9، «.» و «_»؛ نقطه نه در ابتدا/انتها و نه پشت سر هم.
const HANDLE_RE = /^(?!\.)(?!.*\.\.)(?!.*\.$)[a-z0-9._]{1,30}$/;

export function normalizeInstagramHandle(input) {
  if (typeof input !== "string") return null;
  let value = input.trim();
  const url = value.match(/^(?:https?:\/\/)?(?:www\.)?instagram\.com\/([^/?#\s]+)/i);
  if (url) value = url[1];
  value = value.replace(/^@/, "").toLowerCase();
  return HANDLE_RE.test(value) ? value : null;
}

export const INSTAGRAM_HANDLE_ERROR =
  "آیدی اینستاگرام معتبر نیست (فقط حروف انگلیسی، عدد، نقطه و _ تا ۳۰ نویسه)";
