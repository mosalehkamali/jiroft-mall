/**
 * هندسه‌ی شیشه‌ی چهارتکه‌ی صفحه‌ی اصلی: چهار ذوزنقه‌ی نامنظم که مثلِ پازل کنارِ هم جفت می‌شوند.
 * مختصات کسری از عرض/ارتفاعِ کلِ شیشه‌اند. ترتیبِ تکه‌ها همان ترتیبِ store.config است:
 * اولی و دومی آدم‌های ایستاده (تکه‌ی بلند)، سومی کودک، چهارمی کالا (تکه‌ی پهن).
 *
 * WIDE: دو تکه‌ی بلند در دو طرف و دو تکه روی هم در وسط · TALL (موبایل): دو در دو با برش‌های مورب
 */
/** نقطه‌ی t از راهِ p به q؛ برشی که به برشِ دیگر می‌رسد باید دقیقاً روی همان خط باشد */
const along = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];

const a = [0.405, 0.012], b = [0.245, 1], c = [0.685, 0], d = [0.782, 0.985];
const wide = { a, b, c, d, l: along(a, b, 0.485), r: along(c, d, 0.6) };
const tall = { t: [0.6, 0], b: [0.6, 1], l: [0, 0.497], r: [1, 0.571] };
const seam = along(tall.l, tall.r, 0.41);

export const SHARDS = {
  wide: [
    [wide.c, [1, 0.03], [0.985, 0.97], wide.d],
    [[0.012, 0.035], wide.a, wide.b, [0, 0.965]],
    [wide.a, wide.c, wide.r, wide.l],
    [wide.l, wide.r, wide.d, wide.b],
  ],
  tall: [
    [tall.t, [0.985, 0.02], tall.r, seam],
    [[0, 0.015], tall.t, seam, tall.l],
    [seam, tall.r, [0.98, 1], tall.b],
    [tall.l, seam, tall.b, [0.02, 0.985]],
  ],
};

export const shardClipPath = (shard) =>
  `polygon(${shard.map(([x, y]) => `${+(x * 100).toFixed(2)}% ${+(y * 100).toFixed(2)}%`).join(", ")})`;

export function shardBounds(points) {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const left = Math.min(...xs);
  const top = Math.min(...ys);
  const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
  const cx = mean(xs);
  // دو نقطه‌ی اولِ هر تکه ضلعِ بالایی‌اند؛ سرِ آدم زیرِ همین ضلعِ مورب می‌نشیند، نه زیرِ بالاترین گوشه
  const [[ax, ay], [bx, by]] = points;
  const roof = ay + ((by - ay) * (cx - ax)) / (bx - ax);
  return { left, top, width: Math.max(...xs) - left, height: Math.max(...ys) - top, cx, cy: mean(ys), roof };
}

/**
 * جای عکس زیرِ یک تکه (پیکسل). aspect = ارتفاع / عرضِ عکس.
 *   whole: عکسِ کالا کامل دیده می‌شود؛ وگرنه آدم از بالا چیده و از پایین با لبه‌ی شیشه بریده می‌شود.
 *   zoom: کوچک‌تر از ۱ هم فقط تا جایی کوچک می‌کند که عکس به پایینِ شیشه برسد.
 */
export function photoRect(bounds, aspect, { whole = false, zoom = 1 } = {}) {
  if (whole) {
    const room = { width: bounds.width * 0.84, height: bounds.height * 0.78 };
    const width = Math.min(room.width, room.height / aspect);
    const height = width * aspect;
    // جای خالیِ کنارِ کالا سمتِ راست می‌ماند (نام آنجاست) و جای خالیِ بالا و پایین بیشتر زیرِ آن
    return {
      left: bounds.cx - width / 2 - (room.width - width) * 0.47,
      top: bounds.cy - height / 2 - (room.height - height) * 0.17,
      width,
      height,
    };
  }
  const top = bounds.roof + bounds.height * 0.06;
  const width = Math.max(bounds.width * 0.92 * zoom, (bounds.top + bounds.height - top) / aspect);
  return { left: bounds.cx - width / 2, top, width, height: width * aspect };
}
