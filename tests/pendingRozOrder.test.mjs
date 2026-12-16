// The RozPardakht code form survives a page refresh; a new customer stays logged in.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";
register("./aliasHooks.mjs", import.meta.url);

const store = new Map();
globalThis.window = globalThis;
globalThis.sessionStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) };
const p = await import("../src/lib/pendingCheckout.js");
const base = { paymentMethod: "ROZPARDAKHT", addressId: "a1" };

test("the waiting order is remembered until it is cleared, replaced or too old", (t) => {
  p.savePendingCheckout(base);
  assert.equal(p.getPendingRozOrder(), null);
  p.setPendingRozOrder("o1");
  assert.equal(p.getPendingRozOrder(), "o1");
  assert.equal(p.getPendingCheckout().addressId, "a1");
  p.setPendingRozOrder(null);
  assert.equal(p.getPendingRozOrder(), null);

  p.setPendingRozOrder("o2");
  p.savePendingCheckout(base); // back through "sign order"
  assert.equal(p.getPendingRozOrder(), null);

  p.setPendingRozOrder("o3");
  t.mock.timers.enable({ apis: ["Date"], now: Date.now() + 31 * 60000 });
  assert.equal(p.getPendingRozOrder(), null);
});

test("every login route keeps the session for the same 15 days", () => {
  for (const route of ["register", "login", "google/callback"]) {
    const source = readFileSync(new URL(`../src/app/api/auth/${route}/route.js`, import.meta.url), "utf8");
    const cookie = source.match(/cookies\.set\('accessToken'[\s\S]*?maxAge: ([^,\n]+)/);
    assert.equal(cookie?.[1].trim(), "15 * 24 * 60 * 60", route);
  }
});
