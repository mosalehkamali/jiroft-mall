/**
 * «آیتم‌های بالای صفحه»ی محصول — تنظیماتِ محصول، اولین بخش.
 *
 * زیرِ نامِ محصول، جای توضیحِ کوتاه، یک ردیف آیتم: هر آیتم یک «نمایش» دارد (کارت،
 * دکمه یا متنِ ساده) و یک «رفتار با کلیک» (هیچ، باز کردنِ لینک، یا باز کردنِ مودالی
 * که محتوایش با بلوک‌ها — دقیقاً مثلِ مینی‌مقاله — ساخته می‌شود).
 *
 * این فایل خالص است (بدونِ mongoose) تا فرمِ ادمین و API با یک قاعده بسنجند.
 * بلوک‌های مودال اینجا سنجیده نمی‌شوند: صفحه‌ی خودشان دارند و API فهرست، آن‌ها را
 * از داده‌ی ذخیره‌شده برمی‌دارد (`existing`)، پس ذخیره‌ی فهرست هرگز مودالی را پاک
 * نمی‌کند — جز وقتی خودِ آیتم حذف شود.
 */

export const TOP_ITEM_DISPLAYS = ["card", "button", "text"];
export const TOP_ITEM_ACTIONS = ["none", "link", "modal"];
export const MAX_TOP_ITEMS = 8;
export const TOP_ITEM_LIMITS = { title: 200, text: 400, modalTitle: 120, url: 2000 };

export const TOP_ITEM_DISPLAY_LABELS = { card: "کارت", button: "دکمه", text: "متن ساده" };
export const TOP_ITEM_ACTION_LABELS = { none: "بدون عمل", link: "باز کردن لینک", modal: "باز کردن مودال" };

const ID_PATTERN = /^[A-Za-z0-9_-]{4,40}$/;

export function newTopItemId() {
  return `ti-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

export function emptyTopItem() {
  return { id: newTopItemId(), display: "button", title: "", text: "", image: "", action: "none", url: "", newTab: false, modalTitle: "" };
}

const str = (value, max) => (typeof value === "string" ? value.trim().slice(0, max) : "");

/** مسیرِ داخلی (/…)، لنگر (#…)، http(s)، mailto و tel. هر چیزِ دیگر (javascript:، //host) → "". */
export function safeTopItemUrl(value, { media = false } = {}) {
  const raw = str(value, TOP_ITEM_LIMITS.url);
  if (!raw) return "";
  if (raw.startsWith("/") && !raw.startsWith("//") && !raw.startsWith("/\\")) return raw;
  if (!media && /^#[^\s]*$/.test(raw)) return raw;
  try {
    const url = new URL(raw);
    const allowed = media ? ["http:", "https:"] : ["http:", "https:", "mailto:", "tel:"];
    return allowed.includes(url.protocol) ? url.toString() : "";
  } catch {
    return "";
  }
}

/**
 * @param {unknown} input       فهرستِ آیتم‌ها از فرم
 * @param {{ existing?: Array }} options  آیتم‌های ذخیره‌شده (برای نگه‌داشتنِ بلوک‌های مودال)
 * @returns {{ items: Array, errors: Record<string,string> }}
 *   خطاها کلیدِ `<index>.<field>` دارند تا فرم کنارِ همان فیلد نشانشان دهد.
 */
export function sanitizeTopItems(input, { existing = [] } = {}) {
  const errors = {};
  if (!Array.isArray(input)) return { items: [], errors: { list: "فهرست آیتم‌ها نامعتبر است" } };
  if (input.length > MAX_TOP_ITEMS) errors.list = `حداکثر ${MAX_TOP_ITEMS} آیتم مجاز است`;

  const stored = new Map((Array.isArray(existing) ? existing : []).map((item) => [item?.id, item]));
  const ids = new Set();
  const items = [];

  input.slice(0, MAX_TOP_ITEMS).forEach((raw, index) => {
    const item = raw && typeof raw === "object" ? raw : {};
    const fail = (field, message) => { errors[`${index}.${field}`] = message; };

    let id = typeof item.id === "string" && ID_PATTERN.test(item.id) ? item.id : "";
    if (!id || ids.has(id)) id = newTopItemId();
    ids.add(id);

    const display = TOP_ITEM_DISPLAYS.includes(item.display) ? item.display : null;
    if (!display) fail("display", "نوعِ نمایش را انتخاب کنید");
    const action = TOP_ITEM_ACTIONS.includes(item.action) ? item.action : "none";

    const title = str(item.title, TOP_ITEM_LIMITS.title);
    if (!title) fail("title", display === "button" ? "متنِ دکمه را بنویسید" : "متن را بنویسید");

    const out = { id, display: display || "button", title, action };

    if (display === "card") {
      const text = str(item.text, TOP_ITEM_LIMITS.text);
      if (text) out.text = text;
      if (item.image) {
        const image = safeTopItemUrl(item.image, { media: true });
        if (image) out.image = image;
        else fail("image", "آدرسِ تصویر معتبر نیست");
      }
    }

    if (action === "link") {
      const url = safeTopItemUrl(item.url);
      if (!url) fail("url", str(item.url, 10) ? "لینک معتبر نیست (با / یا https:// شروع شود)" : "لینک را وارد کنید");
      out.url = url;
      out.newTab = item.newTab === true;
    }

    if (action === "modal") {
      const modalTitle = str(item.modalTitle, TOP_ITEM_LIMITS.modalTitle);
      if (modalTitle) out.modalTitle = modalTitle;
    }

    // محتوای مودال با هر رفتاری نگه داشته می‌شود: برگرداندنِ رفتار به «مودال» آن را برمی‌گرداند.
    const blocks = stored.get(id)?.blocks;
    out.blocks = Array.isArray(blocks) ? blocks : [];

    items.push(out);
  });

  return { items, errors };
}

/** آیتمی که روی سایت کلیک‌پذیر است: لینکِ معتبر، یا مودالی که دست‌کم یک بلوک دارد. */
export function topItemIsActive(item) {
  if (item?.action === "link") return Boolean(item.url);
  if (item?.action === "modal") return Array.isArray(item.blocks) && item.blocks.length > 0;
  return false;
}

/** شکلِ آیتم برای فرمِ ادمین: بلوک‌های مودال جا می‌مانند، فقط تعدادشان می‌آید. */
export function adminTopItems(items) {
  return (Array.isArray(items) ? items : []).map(({ blocks, ...item }) => ({
    ...item,
    blockCount: Array.isArray(blocks) ? blocks.length : 0,
  }));
}
