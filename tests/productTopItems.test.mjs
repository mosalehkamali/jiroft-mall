/**
 * tests/productTopItems.test.mjs — «آیتم‌های بالای صفحه»ی محصول و برگشت پس از ذخیره.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

register("./aliasHooks.mjs", import.meta.url);

const { sanitizeTopItems, safeTopItemUrl, topItemIsActive, adminTopItems, MAX_TOP_ITEMS } = await import("../src/lib/productTopItems.js");
const { readReturnTo, withReturnTo } = await import("../src/lib/adminReturnTo.js");
const { splitProductName } = await import("../src/lib/productName.js");

test("valid items keep only the fields their display/action use", () => {
  const { items, errors } = sanitizeTopItems([
    { id: "item-one", display: "card", title: " ارسال رایگان ", text: "برای خرید بالای ۵ میلیون", image: "https://ik.imagekit.io/x/a.png", action: "link", url: "/pages/shipping", newTab: true, modalTitle: "x" },
    { id: "item-two", display: "button", title: "راهنمای سایز", text: "dropped", image: "https://x/y.png", action: "modal", modalTitle: "جدول سایز" },
    { id: "item-3333", display: "text", title: "گارانتی اصالت", action: "none", url: "/ignored" },
  ]);
  assert.deepEqual(errors, {});
  assert.deepEqual(items[0], { id: "item-one", display: "card", title: "ارسال رایگان", action: "link", text: "برای خرید بالای ۵ میلیون", image: "https://ik.imagekit.io/x/a.png", url: "/pages/shipping", newTab: true, blocks: [] });
  assert.deepEqual(items[1], { id: "item-two", display: "button", title: "راهنمای سایز", action: "modal", modalTitle: "جدول سایز", blocks: [] });
  assert.deepEqual(items[2], { id: "item-3333", display: "text", title: "گارانتی اصالت", action: "none", blocks: [] });
});

test("missing title, bad display and unsafe links are reported per field", () => {
  const { errors } = sanitizeTopItems([
    { id: "aaaa", display: "card", title: "  ", action: "none" },
    { id: "bbbb", display: "banner", title: "x" },
    { id: "cccc", display: "button", title: "x", action: "link", url: "javascript:alert(1)" },
    { id: "dddd", display: "button", title: "x", action: "link", url: "" },
    { id: "eeee", display: "card", title: "x", image: "javascript:x" },
  ]);
  assert.deepEqual(Object.keys(errors).sort(), ["0.title", "1.display", "2.url", "3.url", "4.image"]);
  assert.equal(sanitizeTopItems("nope").errors.list.length > 0, true);
  assert.ok(sanitizeTopItems(Array.from({ length: MAX_TOP_ITEMS + 1 }, (_, i) => ({ id: `item-${i}`, display: "text", title: "t" }))).errors.list);
});

test("saving the list never drops modal blocks of an item that stays — even if its action changed", () => {
  const blocks = [{ id: "b1", type: "paragraph", data: { text: "x" } }];
  const existing = [{ id: "keep-me", blocks }, { id: "gone-one", blocks }];
  const { items } = sanitizeTopItems([
    { id: "keep-me", display: "button", title: "a", action: "link", url: "https://example.com", blocks: [] },
    { id: "new-item", display: "button", title: "b", action: "modal", blocks: [{ id: "smuggled", type: "paragraph" }] },
  ], { existing });
  assert.deepEqual(items[0].blocks, blocks, "blocks come from the database, not the request");
  assert.deepEqual(items[1].blocks, [], "a request cannot write blocks through the list route");
  assert.equal(items.length, 2, "a removed item takes its blocks with it");
});

test("ids: invalid or duplicate ids are replaced, valid ones kept", () => {
  const { items } = sanitizeTopItems([
    { id: "same-id", display: "text", title: "a" },
    { id: "same-id", display: "text", title: "b" },
    { id: "<script>", display: "text", title: "c" },
  ]);
  assert.equal(items[0].id, "same-id");
  assert.notEqual(items[1].id, "same-id");
  assert.match(items[2].id, /^[A-Za-z0-9_-]{4,40}$/);
});

test("urls and clickability", () => {
  assert.equal(safeTopItemUrl("/a/b?c=1"), "/a/b?c=1");
  assert.equal(safeTopItemUrl("#reviews"), "#reviews");
  assert.equal(safeTopItemUrl("//evil.com"), "");
  assert.equal(safeTopItemUrl("/\\evil.com"), "");
  assert.equal(safeTopItemUrl("tel:+989120000000"), "tel:+989120000000");
  assert.equal(safeTopItemUrl("#x", { media: true }), "");
  assert.equal(topItemIsActive({ action: "modal", blocks: [] }), false, "an empty modal is not clickable");
  assert.equal(topItemIsActive({ action: "modal", blocks: [{}] }), true);
  assert.equal(topItemIsActive({ action: "link", url: "/x" }), true);
  assert.deepEqual(adminTopItems([{ id: "x", blocks: [{}, {}] }]), [{ id: "x", blockCount: 2 }]);
});

test("return-to after create/edit only goes back inside the admin panel", () => {
  assert.equal(withReturnTo("/p-admin/admin-products/edit/1", "/p-admin/admin-products?page=3&q=راکت"), "/p-admin/admin-products/edit/1?from=%2Fp-admin%2Fadmin-products%3Fpage%3D3%26q%3D%D8%B1%D8%A7%DA%A9%D8%AA");
  assert.equal(withReturnTo("/a?x=1", "/p-admin"), "/a?x=1&from=%2Fp-admin");
  assert.equal(readReturnTo("/p-admin/admin-products?page=3", "/fb"), "/p-admin/admin-products?page=3");
  assert.equal(readReturnTo("https://evil.com/p-admin", "/fb"), "/fb");
  assert.equal(readReturnTo("//evil.com", "/fb"), "/fb");
  assert.equal(readReturnTo("/p-user/orders", "/fb"), "/fb");
  assert.equal(readReturnTo("/p-adminx", "/fb"), "/fb");
  assert.equal(readReturnTo(undefined, "/fb"), "/fb");
});

test("product names split into a Persian part and an LTR part on one line", () => {
  assert.deepEqual(splitProductName("راکت تنیس Wilson Pro Staff 97 (2024)"), { farsi: "راکت تنیس", english: "Wilson Pro Staff 97 (2024)" });
  assert.deepEqual(splitProductName("کفش پیاده‌روی"), { farsi: "کفش پیاده‌روی", english: "" });
  assert.deepEqual(splitProductName(null), { farsi: "", english: "" });
});
