import test from "node:test";
import assert from "node:assert/strict";
import { isValidSlideMobileImage } from "../src/lib/slideImage.js";

test("slide mobile image accepts none or an http(s) URL", () => {
  for (const v of ["", "https://ik.imagekit.io/x/slides/m.webp", "http://example.com/a.jpg"]) assert.equal(isValidSlideMobileImage(v), true, v);
});

test("slide mobile image refuses anything else", () => {
  for (const v of [undefined, null, 5, "javascript:alert(1)", "data:image/png;base64,AA", "/local.jpg", "https://a b.com/x.jpg", "https://u:p@example.com/x.jpg"])
    assert.equal(isValidSlideMobileImage(v), false, String(v));
});
