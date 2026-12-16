import test from "node:test";
import assert from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises";
import { shouldRunUnpaidOrderTimer, startUnpaidOrderTimer } from "../src/lib/unpaidOrderTimer.js";

const env = { NODE_ENV: "production" };

test("only a long-running production server runs the timer", () => {
  assert.equal(shouldRunUnpaidOrderTimer(env), true);
  assert.equal(shouldRunUnpaidOrderTimer({ NODE_ENV: "development" }), false);
  assert.equal(shouldRunUnpaidOrderTimer({ ...env, VERCEL: "1" }), false);
  assert.equal(shouldRunUnpaidOrderTimer({ ...env, NEXT_PHASE: "phase-production-build" }), false);
  assert.equal(startUnpaidOrderTimer({ env: {} }), null);
});

test("a failed run does not stop later ones, and runs never overlap", async () => {
  let calls = 0, active = 0, most = 0;
  const run = async () => {
    calls++; most = Math.max(most, ++active);
    await sleep(25);
    active--;
    if (calls === 1) throw new Error("db down");
    return 0;
  };
  const timer = startUnpaidOrderTimer({ env, run, every: 5 });
  await sleep(250);
  clearInterval(timer);
  assert.ok(calls >= 2);
  assert.equal(most, 1);
});
