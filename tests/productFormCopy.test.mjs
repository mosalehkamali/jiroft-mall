/**
 * tests/productFormCopy.test.mjs
 *
 * نگهبانِ «بارگذاری از محصول دیگر» در فرمِ ساختِ محصول:
 *   - همه‌ی فیلدهای قابل‌ساخت کپی شوند (اگر کلیدِ تازه‌ای به مسیرِ ساخت اضافه شود
 *     و اینجا فراموش شود، تستِ آخر صدا می‌کند)،
 *   - نام، تصاویر، SKU و موجودی هرگز کپی نشوند،
 *   - تصاویری که ادمین پیش از بارگذاری آپلود کرده گم نشوند.
 *
 * اجرا: npm test -- productFormCopy
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { buildProductCopy } from "../src/lib/productFormCopy.mjs";
import { makeComboKey } from "../src/lib/variantKey.js";

const source = () => ({
  _id: "p1",
  name: "Wilson Blade 98",
  slug: "wilson-blade-98",
  sku: "WIL-1234",
  stock: 7,
  shortDescription: "کوتاه",
  longDescription: "بلند",
  color: "#112233",
  basePrice: 1000,
  mainImage: "https://ik/main.jpg",
  gallery: ["https://ik/g1.jpg"],
  tag: ["تنیس", "راکت"],
  brand: { _id: "b1", name: "Wilson" },
  serie: { _id: "s1" },
  limitedEdition: { _id: "le1" },
  sport: { _id: "sp1" },
  athlete: [{ _id: "a1" }, "a2"],
  category: {
    _id: "c1",
    attributes: [
      { name: "Head Size", type: "number" },
      { name: "Level", type: "select" },
      { name: "Note", type: "text" },
    ],
    customTab: { items: [{ _id: "t1", title: "گارانتی" }, { _id: "t2", title: "ارسال" }] },
  },
  attributes: { "Head Size": 98, Level: ["L2", "L3"], Note: "x" },
  technicalStats: { power: 70 },
  customTabItems: ["t2"],
  label: "hot",
  targetAudience: "همه",
  isActive: false,
  purchasable: false,
  customFields: { warranty: "12" },
  variantMeta: {
    grip: { "L2": { images: ["https://ik/v.jpg"], units: { eu: "2", us: "4 1/4" } } },
    color: { red: { images: ["https://ik/red.jpg"] } },
  },
  variants: [
    { attributes: { grip: "L2", color: "red" }, price: 1000, images: ["https://ik/x.jpg"], stock: 3, sku: "V1" },
    { attributes: { grip: "L3", color: "red" }, price: 1200, images: [], stock: 1 },
    { attributes: { grip: "L3", color: "blue" }, price: 1000 },
  ],
});

test("every creatable field is copied, refs become ids", () => {
  const { formData } = buildProductCopy(source());
  assert.equal(formData.shortDescription, "کوتاه");
  assert.equal(formData.longDescription, "بلند");
  assert.equal(formData.color, "#112233");
  assert.equal(formData.basePrice, 1000);
  assert.equal(formData.category, "c1");
  assert.equal(formData.tag, "تنیس, راکت");
  assert.equal(formData.brand, "b1");
  assert.equal(formData.serie, "s1");
  assert.equal(formData.limitedEdition, "le1");
  assert.equal(formData.sport, "sp1");
  assert.deepEqual(formData.athlete, ["a1", "a2"]);
  assert.deepEqual(formData.attributes, { "Head Size": 98, Level: "L2, L3", Note: "x" });
  assert.deepEqual(formData.technicalStats, { power: 70 });
  assert.deepEqual(formData.customTabItems, ["ارسال"]);
  assert.equal(formData.label, "hot");
  assert.equal(formData.targetAudience, "یونی سکس");
  assert.equal(formData.isActive, false);
  assert.equal(formData.purchasable, false);
  assert.deepEqual(formData.customFields, { warranty: "12" });
});

test("name, images, sku and stock are never copied", () => {
  const copy = buildProductCopy(source());
  const { formData } = copy;
  assert.equal("name" in formData, false);
  assert.equal(formData.mainImage, "");
  assert.deepEqual(formData.gallery, []);
  assert.equal(formData.sku, "");
  assert.equal(formData.stock, "");
  for (const detail of Object.values(copy.variantDetails)) {
    assert.deepEqual(detail.images, []);
    assert.equal("stock" in detail, false);
  }
  assert.equal(JSON.stringify(copy.variantMeta).includes("https://"), false);
});

test("variants: options, custom prices only, unbuilt combos stay unticked, units kept", () => {
  const copy = buildProductCopy(source());
  assert.deepEqual(copy.variantOptions, { grip: ["L2", "L3"], color: ["red", "blue"] });
  assert.equal(copy.variantDetails[makeComboKey({ grip: "L2", color: "red" })].price, "");
  assert.equal(copy.variantDetails[makeComboKey({ grip: "L3", color: "red" })].price, 1200);
  assert.deepEqual(copy.deselectedCombos, [makeComboKey({ grip: "L2", color: "blue" })]);
  assert.deepEqual(copy.variantMeta, { grip: { L2: { units: { eu: "2", us: "4 1/4" }, images: [] } } });
});

test("images the admin already uploaded survive the copy", () => {
  const copy = buildProductCopy(source(), {
    mainImage: "https://ik/mine.jpg",
    gallery: ["https://ik/mine2.jpg"],
    variantMeta: { color: { red: { images: ["https://ik/myred.jpg"] } }, size: { XL: { images: ["z"] } } },
  });
  assert.equal(copy.formData.mainImage, "https://ik/mine.jpg");
  assert.deepEqual(copy.formData.gallery, ["https://ik/mine2.jpg"]);
  assert.deepEqual(copy.variantMeta.color, { red: { images: ["https://ik/myred.jpg"] } });
  // مقدارِ ناموجود در محصولِ مبدأ کنار گذاشته می‌شود
  assert.equal(copy.variantMeta.size, undefined);
});

test("the source object is not mutated or shared", () => {
  const src = source();
  const copy = buildProductCopy(src);
  copy.formData.technicalStats.power = 1;
  copy.formData.customFields.warranty = "0";
  copy.variantMeta.grip.L2.units.eu = "9";
  assert.equal(src.technicalStats.power, 70);
  assert.equal(src.customFields.warranty, "12");
  assert.equal(src.variantMeta.grip.L2.units.eu, "2");
});

test("no key accepted by the create path is forgotten", () => {
  const text = readFileSync(new URL("../services/productWrite.service.js", import.meta.url), "utf8");
  const block = text.match(/const\s*\{([^}]*)\}\s*=\s*body;/);
  assert.ok(block, "productWrite.service.js destructures body");
  const accepted = [...block[1].matchAll(/[A-Za-z]+/g)].map((m) => m[0]);
  const copy = buildProductCopy(source());
  const covered = new Set([
    ...Object.keys(copy.formData),
    "name", // ادمین وارد می‌کند
    "category", "brand",
    // واریانت‌ها جدا برگردانده می‌شوند
    "variantOptions", "variantDetails", "selectedCombos", "variantMeta",
  ]);
  const missing = accepted.filter((key) => !covered.has(key));
  assert.deepEqual(missing, [], `fields not handled by buildProductCopy: ${missing.join(", ")}`);
});
