import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import sharp from "sharp";

const caches = new WeakMap();
const MAX_BYTES = 16 * 1024 * 1024;
const LEASE_MS = 60_000;

// Each Db has its own bounded LRU and in-flight requests. serveMedia verifies
// the source still exists before consulting either cache.
function remember(cache, key, result) {
  const size = result.body?.length ?? 0;
  if (size > MAX_BYTES) return;
  while (cache.bytes + size > MAX_BYTES || cache.recent.size >= 512) {
    const oldest = cache.recent.keys().next().value;
    cache.bytes -= cache.recent.get(oldest).body?.length ?? 0;
    cache.recent.delete(oldest);
  }
  cache.bytes += size;
  cache.recent.set(key, result);
}

async function resize(bucket, source, width, quality) {
  const chunks = [];
  for await (const chunk of bucket.openDownloadStream(source)) chunks.push(chunk);
  const original = Buffer.concat(chunks);
  const image = sharp(original, { limitInputPixels: 40000000 });
  const info = await image.metadata();
  if (info.width > width && !(info.pages > 1)) {
    const scaled = await image.rotate().resize({ width, withoutEnlargement: true }).webp({ quality }).toBuffer();
    if (scaled.length < original.length) return { body: scaled };
  }
  // Persist the decision, without storing another copy of the original.
  return { body: null, original };
}

async function loadVariant(db, bucket, key, source, width, quality) {
  const variants = db.collection("media.variants");
  const owner = randomUUID();
  const deadline = Date.now() + LEASE_MS + 5000;
  let pause = 50;
  for (;;) {
    const row = await variants.findOne({ _id: key }, { promoteBuffers: true });
    if (row?.ready) return { body: row.body };
    if (Date.now() >= deadline) throw new Error("Image variant wait timed out");

    // A unique _id coordinates separate Node workers. A crashed worker's
    // claim can be reclaimed, and a late writer cannot overwrite its successor.
    const until = new Date(Date.now() + LEASE_MS);
    if (!row) {
      try {
        await variants.insertOne({ _id: key, source, width, quality, owner, until });
        break;
      } catch (error) {
        if (error.code !== 11000) throw error;
      }
    } else if (row.until <= new Date()) {
      const claim = await variants.updateOne(
        { _id: key, owner: row.owner, until: row.until },
        { $set: { owner, until } },
      );
      if (claim.matchedCount) break;
    }
    await delay(pause);
    pause = Math.min(pause * 2, 500);
  }

  let result;
  try {
    result = await resize(bucket, source, width, quality);
    // Raster uploads are capped at 5 MiB and we only store smaller WebPs.
    await variants.updateOne(
      { _id: key, owner },
      { $set: { ready: true, body: result.body }, $unset: { owner: "", until: "" } },
    );
  } catch (error) {
    await variants.deleteOne({ _id: key, owner }).catch(() => {});
    if (!result) throw error;
    // Still deliver the exact output if MongoDB failed during publication.
    console.warn("Image variant write failed", key, error.name);
    return { ...result, retry: true };
  }
  return result;
}

export async function imageVariant(db, bucket, source, width, quality) {
  const key = `v1:${source}:${width}:${quality}`;
  if (!caches.has(db)) caches.set(db, { recent: new Map(), pending: new Map(), bytes: 0 });
  const cache = caches.get(db);
  const hit = cache.recent.get(key);
  if (hit) {
    cache.recent.delete(key);
    cache.recent.set(key, hit);
    return hit;
  }
  if (cache.pending.has(key)) return cache.pending.get(key);
  const task = loadVariant(db, bucket, key, source, width, quality);
  cache.pending.set(key, task);
  try {
    const result = await task;
    if (!result.retry) remember(cache, key, { body: result.body });
    return result;
  } finally {
    cache.pending.delete(key);
  }
}
