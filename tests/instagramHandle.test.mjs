import assert from "node:assert/strict";
import { normalizeInstagramHandle as n } from "../src/lib/instagramHandle.js";

assert.equal(n("Ali.Reza_90"), "ali.reza_90");
assert.equal(n("  @ali  "), "ali");
assert.equal(n("https://www.instagram.com/Ali_1/?igsh=xyz"), "ali_1");
assert.equal(n("instagram.com/ali"), "ali");
assert.equal(n("a".repeat(30)), "a".repeat(30));

for (const bad of ["", "@", "a".repeat(31), ".ali", "ali.", "al..i", "علی", "ali reza", "ali-reza", null, 5]) {
  assert.equal(n(bad), null, `should reject ${JSON.stringify(bad)}`);
}

console.log("instagramHandle: ok");
