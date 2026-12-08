/**
 * src/lib/productFormCopy.mjs
 *
 * منطقِ خالصِ «بارگذاری از محصول دیگر» در فرمِ ساختِ محصول — همتای
 * categoryFormCopy.mjs برای دسته.
 *
 * محصولِ مبدأ (خروجیِ ادمینیِ GET /api/product/[id]، با category و variants
 * پاپیولیت‌شده) به شکلِ استیتِ ProductCreateForm برگردانده می‌شود.
 *
 * چیزهایی که عمداً کپی نمی‌شوند:
 *   - name            : نامِ محصولِ تازه را ادمین وارد می‌کند.
 *   - همه‌ی تصاویر     : mainImage، gallery، تصاویرِ هر مقدار (variantMeta) و هر ترکیب.
 *                       تصاویری که ادمین پیش از بارگذاری آپلود کرده *حفظ* می‌شوند.
 *   - sku             : یکتاست؛ کپی‌اش ساخت را با 409 رد می‌کرد. خالی = ساختِ خودکار.
 *   - stock (محصول و ترکیب‌ها): موجودیِ کالای دیگری است (و از محک می‌آید)؛ کپی‌اش
 *                       کالای ناموجود را قابل‌فروش نشان می‌داد.
 * slug را سرور از روی name می‌سازد.
 */

import { makeComboKey } from "./variantKey.js";
import { normalizeTargetAudience } from "../../utils/targetAudience.js";

const idOf = (value) => {
  const candidate = value?._id ?? value;
  return candidate === undefined || candidate === null ? "" : String(candidate);
};

/** مقدارهای ذخیره‌شده‌ی ویژگی‌های ثابت → مقدارِ ورودی‌های فرم (select با کاما). */
export function normalizeInitialAttributes(attributes = {}, categoryAttributes = []) {
  const result = {};
  for (const attr of categoryAttributes) {
    const value = attributes?.[attr.name];
    if (attr.type === "select") {
      result[attr.name] = Array.isArray(value) ? value.join(", ") : (value ?? "");
    } else {
      result[attr.name] = value ?? "";
    }
  }
  return result;
}

/** Cartesian product of variantOptions — mirrors the backend logic exactly */
export function generateCombinations(options = {}) {
  const keys = Object.keys(options).filter(
    (k) => Array.isArray(options[k]) && options[k].length > 0,
  );
  if (keys.length === 0) return [];

  const result = [];
  const helper = (index, current) => {
    if (index === keys.length) {
      result.push({ ...current });
      return;
    }
    for (const val of options[keys[index]]) helper(index + 1, { ...current, [keys[index]]: val });
  };
  helper(0, {});
  return result;
}

/**
 * @param source  محصولِ مبدأ (ادمینی، پاپیولیت‌شده)
 * @param current تصاویری که ادمین پیش از بارگذاری آپلود کرده و نباید گم شوند:
 *                { mainImage, gallery, variantMeta }
 */
export function buildProductCopy(source, current = {}) {
  if (!source) return null;

  const category = source.category && typeof source.category === "object" ? source.category : null;
  const basePrice = source.basePrice ?? null;

  // ── واریانت‌ها: همان بازسازیِ صفحه‌ی ویرایش، بدونِ تصویر و موجودی ──
  const variantOptions = {};
  const variantDetails = {};
  for (const v of source.variants || []) {
    const attrs = v?.attributes || {};
    for (const [key, val] of Object.entries(attrs)) {
      if (!variantOptions[key]) variantOptions[key] = [];
      if (!variantOptions[key].includes(val)) variantOptions[key].push(val);
    }
    // قیمتِ برابر با پایه یعنی «بدون قیمت ویژه» (همان قاعده‌ی فرمِ ویرایش)
    const isCustomPrice =
      v.price != null && (basePrice == null || Number(v.price) !== Number(basePrice));
    variantDetails[makeComboKey(attrs)] = { price: isCustomPrice ? v.price : "", images: [] };
  }
  // ترکیب‌هایی که مبدأ نساخته بود، در کپی هم تیک‌نخورده می‌مانند
  const deselectedCombos = generateCombinations(variantOptions)
    .map(makeComboKey)
    .filter((key) => !(key in variantDetails));

  // ── متادیتای مقدارها: واحدها کپی، تصاویر فقط از آپلودهای خودِ ادمین ──
  const variantMeta = {};
  for (const [attrName, values] of Object.entries(variantOptions)) {
    for (const val of values) {
      const units = source.variantMeta?.[attrName]?.[val]?.units;
      const images = current.variantMeta?.[attrName]?.[val]?.images || [];
      const hasUnits = units && typeof units === "object" && Object.keys(units).length > 0;
      if (!hasUnits && !images.length) continue;
      variantMeta[attrName] ??= {};
      variantMeta[attrName][val] = {
        ...(hasUnits ? { units: { ...units } } : {}),
        images: [...images],
      };
    }
  }

  // آیتم‌های تبِ سفارشی به شکلِ id ذخیره شده‌اند؛ فرمِ ساخت با عنوان کار می‌کند
  const customTabItems = (source.customTabItems || [])
    .map((itemId) =>
      category?.customTab?.items?.find((it) => idOf(it) === idOf(itemId))?.title,
    )
    .filter(Boolean);

  return {
    formData: {
      shortDescription: source.shortDescription || "",
      longDescription: source.longDescription || "",
      color: source.color || "",
      basePrice: source.basePrice ?? "",
      category: idOf(source.category),
      tag: Array.isArray(source.tag) ? source.tag.join(", ") : source.tag || "",
      brand: idOf(source.brand),
      serie: idOf(source.serie),
      limitedEdition: idOf(source.limitedEdition),
      sport: idOf(source.sport),
      athlete: (Array.isArray(source.athlete) ? source.athlete : source.athlete ? [source.athlete] : [])
        .map(idOf)
        .filter(Boolean),
      attributes: normalizeInitialAttributes(source.attributes || {}, category?.attributes || []),
      technicalStats: { ...(source.technicalStats || {}) },
      customTabItems,
      label: source.label || "none",
      targetAudience: normalizeTargetAudience(source.targetAudience) || "",
      isActive: source.isActive ?? true,
      purchasable: source.purchasable !== false,
      customFields: { ...(source.customFields || {}) },
      sku: "",
      stock: "",
      mainImage: current.mainImage || "",
      gallery: Array.isArray(current.gallery) ? [...current.gallery] : [],
    },
    // مقدارِ خامِ ویژگی‌ها، تا اگر دسته دیرتر بارگذاری شد فرم دوباره نرمالش کند
    rawAttributes: source.attributes || {},
    variantOptions,
    variantDetails,
    deselectedCombos,
    variantMeta,
  };
}
