import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import sharp from "sharp";
import { MongoMemoryServer } from "mongodb-memory-server";
import { serveMedia, storeMedia } from "../src/lib/mediaStorage.js";

test("image variants are generated once across workers and persist across cold reads", async t => {
  const server = await MongoMemoryServer.create();
  const client = new mongoose.mongo.MongoClient(server.getUri(), { monitorCommands: true });
  t.after(async () => { await client.close(); await server.stop(); });
  const db = client.db();
  const variants = db.collection("media.variants");
  const png = await sharp({ create: { width: 600, height: 400, channels: 4,
    background: { r: 70, g: 145, b: 10, alpha: 0.5 } } })
    .composite([{ input: Buffer.from('<svg width="300" height="200"><circle cx="120" cy="80" r="72" fill="red"/></svg>') }])
    .png().toBuffer();
  const { url, publicId } = await storeMedia(db, png, "test.png", "png", {});
  const source = new mongoose.mongo.ObjectId(publicId);
  const request = (handle, query, method = "GET") =>
    serveMedia(handle, new Request("https://store.test" + url + query, { method }), url.split("/").pop());
  const bytes = async response => Buffer.from(await response.arrayBuffer());
  const previous = (width, quality) => sharp(png, { limitInputPixels: 40000000 }).rotate()
    .resize({ width, withoutEnlargement: true }).webp({ quality }).toBuffer();
  let reads = 0, variantReads = 0;
  client.on("commandStarted", ({ command }) => {
    if (command.find === "media.chunks") reads++;
    if (command.find === "media.variants") variantReads++;
  });
  const workers = [db, client.db(), client.db()];
  const expected = await previous(128, 80);
  const requests = await Promise.all(Array.from({ length: 24 }, (_, i) =>
    request(workers[i % workers.length], i % 2 ? "?w=128&q=80" : "?q=90&w=128")));
  for (const response of requests) {
    assert.equal(response.headers.get("Content-Type"), "image/webp");
    assert.equal(Number(response.headers.get("Content-Length")), expected.length);
    assert.deepEqual(await bytes(response), expected);
  }
  assert.equal(reads, 1);
  assert.equal(await variants.countDocuments({ source }), 1);
  const afterRace = variantReads;
  assert.deepEqual(await bytes(await request(db, "?w=128")), expected);
  assert.equal(variantReads, afterRace, "hot hit uses RAM");
  assert.deepEqual(await bytes(await request(client.db(), "?w=128")), expected);
  assert.equal(variantReads, afterRace + 1, "cold hit uses MongoDB");
  assert.equal(reads, 1, "neither hit reopens the original");

  for (const [width, quality] of [[128, 85], [256, 80]]) {
    const result = await request(db, "?w=" + width + "&q=" + quality);
    assert.deepEqual(await bytes(result), await previous(width, quality));
  }
  assert.equal(await variants.countDocuments({ source, ready: true }), 3);
  const head = await request(client.db(), "?w=128", "HEAD");
  assert.equal(head.body, null);
  assert.equal(Number(head.headers.get("Content-Length")), expected.length);

  // A size that would enlarge the original only stores a marker.
  for (const handle of [db, client.db()]) {
    const response = await request(handle, "?w=1920");
    assert.equal(response.headers.get("Content-Type"), "image/png");
    assert.deepEqual(await bytes(response), png);
  }
  assert.equal((await variants.findOne({ source, width: 1920 })).body, null);
  for (const query of ["", "?w=300", "?w=-1"]) {
    assert.deepEqual(await bytes(await request(db, query)), png);
  }
  assert.equal(await variants.countDocuments(), 4);

  await variants.insertOne({ _id: "v1:" + publicId + ":64:80", source, width: 64, quality: 80,
    owner: "stopped-worker", until: new Date(0) });
  assert.deepEqual(await bytes(await request(db, "?w=64")), await previous(64, 80));
  assert.equal(await variants.countDocuments({ ready: true }), 5);

  // Simulate a decoder failure without changing the bytes of the source.
  const decode = t.mock.method(sharp.prototype, "metadata", async () => {
    throw new Error("Temporary decoder failure");
  });
  const fallback = await request(db, "?w=384");
  assert.equal(fallback.headers.get("Cache-Control"), "no-store");
  assert.deepEqual(await bytes(fallback), png);
  assert.equal(await variants.countDocuments({ source, width: 384 }), 0);
  decode.mock.restore();
  assert.deepEqual(await bytes(await request(db, "?w=384")), await previous(384, 80));
  assert.equal(await variants.countDocuments({ source, width: 384, ready: true }), 1);

  await new mongoose.mongo.GridFSBucket(db, { bucketName: "media" }).delete(source);
  assert.equal((await request(db, "?w=128")).status, 404);
  assert.equal((await request(client.db(), "?w=128")).status, 404);
});
