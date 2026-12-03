/**
 * tests/homeLookbook.test.mjs — استندِ استایل‌های صفحه‌ی اصلی: پاک‌سازیِ داده و هندسه‌ی چیدمان.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

register("./aliasHooks.mjs", import.meta.url);

const { sanitizeLookbook, wrapOffset, lookbookLayout } = await import("../src/lib/homeLookbook.js");

const ID = "64b7f0c2a1b2c3d4e5f60718";

test("sanitizeLookbook keeps valid looks, clamps points and drops broken hotspots", () => {
  const { slides, productIds } = sanitizeLookbook([
    { image: "https://ik.imagekit.io/x/a.png", hotspots: [
      { x: 120, y: -5, dir: "up-left", product: ID },
      { x: 10, y: 10, dir: "sideways", product: ID },
      { x: 10, y: 10, dir: "up-right", product: "nope" },
      { x: "a", y: 10, dir: "up-right", product: ID },
    ] },
    { image: "", hotspots: [] },
    { image: "javascript:alert(1)" },
    "junk",
  ]);
  assert.equal(slides.length, 1);
  assert.deepEqual(slides[0].hotspots, [{ x: 100, y: 0, dir: "up-left", product: ID }]);
  assert.deepEqual(productIds, [ID]);
});

test("sanitizeLookbook tolerates a non-array", () => {
  assert.deepEqual(sanitizeLookbook(null), { slides: [], productIds: [] });
});

test("wrapOffset wraps into [-n/2, n/2)", () => {
  assert.equal(wrapOffset(0, 0, 5), 0);
  assert.equal(wrapOffset(4, 0, 5), -1);
  assert.equal(wrapOffset(1, 0, 5), 1);
  assert.equal(wrapOffset(0, 4, 5), 1);
  assert.equal(wrapOffset(0, 0.5, 4), -0.5);
});

for (const mobile of [false, true]) {
  test(`front look is sharp and full size (${mobile ? "mobile" : "desktop"})`, () => {
    const front = lookbookLayout(0, 6, mobile);
    assert.equal(front.scale, 1);
    assert.equal(front.blur, 0);
    assert.equal(front.opacity, 1);
    const next = lookbookLayout(1, 6, mobile);
    const prev = lookbookLayout(-1, 6, mobile);
    assert.ok(next.x > 0 && prev.x < 0, "next sits on the right, previous on the left");
    assert.ok(next.scale < 1 && next.blur > 0, "side looks are smaller and blurred");
    assert.ok(front.z > next.z);
  });
}

test("mobile with two looks never shows one look on both sides", () => {
  // n=2: offsets are 0 and -1, so one side is empty rather than duplicated
  assert.equal(wrapOffset(1, 0, 2), -1);
  assert.equal(lookbookLayout(-1, 2, true).opacity, 1);
});

test("mobile hides looks beyond the neighbours", () => {
  assert.equal(lookbookLayout(2, 7, true).opacity, 0);
});
