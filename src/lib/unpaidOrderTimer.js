/**
 * src/lib/unpaidOrderTimer.js — cancels abandoned ONLINE / ROZPARDAKHT orders from inside the
 * server process (src/instrumentation.js), because Chabokan does not run vercel.json crons.
 *
 * Production servers only: not Vercel (its instances sleep; it has the cron), not `next dev`
 * and not `next build`. Several processes at once are fine — expireUnpaidOnlineOrders is idempotent.
 */
export const UNPAID_ORDER_CHECK_MS = 5 * 60000;

export function shouldRunUnpaidOrderTimer(env = process.env) {
  return env.NODE_ENV === "production" && !env.VERCEL && env.NEXT_PHASE !== "phase-production-build";
}

async function expireOnce() {
  const { default: connectToDB } = await import("base/configs/db");
  await import("base/models/registerModels");
  const { expireUnpaidOnlineOrders } = await import("base/services/onlinePayment.service");
  await connectToDB();
  return expireUnpaidOnlineOrders({ recoverZibal: true });
}

/** @returns the interval, or null where the timer must not run */
export function startUnpaidOrderTimer({ env = process.env, run = expireOnce, every = UNPAID_ORDER_CHECK_MS } = {}) {
  if (!shouldRunUnpaidOrderTimer(env)) return null;
  let busy = false;
  const timer = setInterval(async () => {
    if (busy) return; // a slow database must not stack runs
    busy = true;
    try {
      const expired = await run();
      if (expired) console.log(`[unpaid-orders] cancelled ${expired}`);
    } catch (err) {
      console.error("[unpaid-orders]", err?.message); // the next run tries again
    } finally {
      busy = false;
    }
  }, every);
  timer.unref?.();
  return timer;
}
