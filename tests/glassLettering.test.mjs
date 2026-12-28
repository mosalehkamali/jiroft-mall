/**
 * tests/glassLettering.test.mjs — هر نامِ شیشه‌های صفحه‌ی اصلی طرحِ خودش را دارد و در کادر می‌ماند.
 */
import test from "node:test";
import assert from "node:assert/strict";
import storeConfig from "../store.config.js";
import { LETTERING, LETTER_STROKE, letteringBox } from "../src/lib/glassLettering.js";

/** نقطه‌های مسیر؛ طرح‌ها فقط M، L، H، V و Z دارند */
function points(path) {
  let x = 0;
  let y = 0;
  return [...path.matchAll(/([MLHVZ])([^MLHVZ]*)/g)].filter(([, c]) => c !== "Z").map(([, c, args]) => {
    const [a, b] = args.trim().split(/\s+/).map(Number);
    if (c === "H") x = a; else if (c === "V") y = a; else [x, y] = [a, b];
    assert.ok(Number.isFinite(x) && Number.isFinite(y), `${c}${args}`);
    return [x, y];
  });
}

for (const { label } of storeConfig.home.glassDoors) {
  test(`${label}: lettering exists and stays inside its box`, () => {
    const art = LETTERING[label];
    assert.ok(art);
    const [left, top, width, height] = letteringBox(art).split(" ").map(Number);
    for (const [list, half] of [[points(art.lines), LETTER_STROKE / 2], [art.dots, 1.05]]) {
      for (const [x, y] of list) {
        assert.ok(x - half >= left && x + half <= left + width, `x ${x}`);
        assert.ok(y - half >= top && y + half <= top + height, `y ${y}`);
      }
    }
  });
}
