/**
 * tests/glassShards.test.mjs — هندسه‌ی شیشه‌ی چهارتکه‌ی صفحه‌ی اصلی.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { SHARDS, photoRect, shardBounds } from "../src/lib/glassShards.js";

const crosses = (points) => points.map(([x, y], i) => {
  const [bx, by] = points[(i + 1) % 4];
  const [cx, cy] = points[(i + 2) % 4];
  return (bx - x) * (cy - by) - (by - y) * (cx - bx);
});
const covers = (points, x, y) => points.every(([ax, ay], i) => {
  const [bx, by] = points[(i + 1) % 4];
  return (bx - ax) * (y - ay) - (by - ay) * (x - ax) >= 0;
});

for (const [name, shards] of Object.entries(SHARDS)) {
  test(`${name}: every piece is a convex, clockwise quadrilateral (the shader relies on it)`, () => {
    assert.equal(shards.length, 4);
    for (const shard of shards) {
      assert.equal(shard.length, 4);
      assert.ok(crosses(shard).every((c) => c > 0.01));
      assert.ok(shard.flat().every((v) => v >= 0 && v <= 1));
    }
  });

  test(`${name}: the pieces fit without overlaps or holes`, () => {
    for (let x = 0.0131; x < 1; x += 0.0217) for (let y = 0.0137; y < 1; y += 0.0219) {
      const hits = shards.filter((shard) => covers(shard, x, y)).length;
      assert.ok(hits <= 1, `overlap at ${x},${y}`);
      if (x > 0.03 && x < 0.97 && y > 0.04 && y < 0.96) assert.equal(hits, 1, `hole at ${x},${y}`);
    }
  });

  test(`${name}: no piece looks like a rectangle`, () => {
    for (const shard of shards) {
      const { width, height } = shardBounds(shard);
      const area = Math.abs(shard.reduce((sum, [x, y], i) => {
        const [nx, ny] = shard[(i + 1) % 4];
        return sum + x * ny - nx * y;
      }, 0)) / 2;
      assert.ok(area / (width * height) < 0.88);
    }
  });
}

test("a person's photo reaches the lower edge of its piece", () => {
  for (const [layout, w, h] of [["tall", 350, 560], ["wide", 760, 460], ["wide", 1360, 700]]) {
    for (const shard of SHARDS[layout].slice(0, 3)) {
      const bounds = shardBounds(shard.map(([x, y]) => [x * w, y * h]));
      const rect = photoRect(bounds, 1.33);
      assert.ok(rect.top + rect.height >= bounds.top + bounds.height);
    }
  }
});
