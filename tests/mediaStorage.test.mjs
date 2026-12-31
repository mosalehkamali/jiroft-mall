import vm from "node:vm";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import test from "node:test";
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import sharp from "sharp";
import { serveMedia, storeMedia, uploadExtension } from "../src/lib/mediaStorage.js";
import { isVideoUrl } from "../src/lib/mediaVideo.js";
import { validateTopBanner } from "../src/lib/topBanner.js";
import { isValidSlideMobileImage } from "../src/lib/slideImage.js";

test("GridFS preserves originals, transparency, PDF isolation and video byte ranges", async t => {
  const server = await MongoMemoryServer.create();
  const client = new mongoose.mongo.MongoClient(server.getUri());
  t.after(async () => { await client.close(); await server.stop(); });
  const db = client.db();
  const get = (url, headers, pdf) => serveMedia(db, new Request("https://store.test" + url, { headers }), url.split("?")[0].split("/").pop(), pdf);
  const bytes = Buffer.alloc(400000, 42);
  const video = await storeMedia(db, bytes, "clip.mp4", "mp4", {});
  assert.ok(isVideoUrl(video.url));
  assert.ok(isValidSlideMobileImage(video.url));
  assert.equal(validateTopBanner({ enabled: true, image: video.url, href: "" }), "");
  const part = await get(video.url, { range: "bytes=260000-262000" });
  assert.equal(part.status, 206);
  assert.equal(part.headers.get("content-range"), "bytes 260000-262000/400000");
  assert.deepEqual(Buffer.from(await part.arrayBuffer()), bytes.subarray(260000, 262001));
  assert.equal((await get(video.url, { range: "bytes=500000-" })).status, 416);
  assert.equal((await (await get(video.url, { range: "bytes=-8" })).arrayBuffer()).byteLength, 8);
  const pdf = await storeMedia(db, Buffer.from("%PDF-1.4"), "x.pdf", "pdf", {});
  assert.equal((await get(pdf.url)).status, 404);
  assert.equal((await get(pdf.url.replace(".pdf", ".jpg"))).status, 404);
  assert.equal((await get(pdf.url, {}, true)).headers.get("content-type"), "application/pdf");
  assert.equal(uploadExtension({ name: "x.JPG", type: "" }), "jpg");
  const original = await sharp({create: { width: 500, height: 500, channels: 4, background: "#00000000" }}).png().toBuffer();
  const dependencies = {
    "next/server": { NextResponse: Response },
    "next/headers": { cookies: async () => ({ get: () => ({ value: "session" }) }) },
    "base/utils/auth": { verifyToken: () => ({ userId: "test" }) },
    "base/configs/db": { default: async () => ({ connection: { db } }) },
    "@/lib/mediaStorage": await import("../src/lib/mediaStorage.js"),
    "@/lib/topBanner": await import("../src/lib/topBanner.js"),
    "@/lib/slideImage": await import("../src/lib/slideImage.js"),
    "@/lib/mediaVideo": await import("../src/lib/mediaVideo.js"),
  };
  const context = vm.createContext({ Buffer, console });
  const route = new vm.SourceTextModule(await readFile(new URL("../src/app/api/upload/route.js", import.meta.url), "utf8"), { context });
  await route.link(name => new vm.SyntheticModule(Object.keys(dependencies[name]), function () {
    for (const [key, value] of Object.entries(dependencies[name])) this.setExport(key, value);
  }, { context }));
  await route.evaluate();
  const form = new FormData();
  form.append("file", new Blob([original], { type: "image/png" }), "img.png");
  const response = await route.namespace.POST(new Request("https://store.test/api/upload", { method: "POST", body: form }));
  assert.equal(response.status, 200);
  const image = await response.json();
  assert.equal(image.url, "/api/media/" + image.publicId + ".png");
  assert.deepEqual(Buffer.from(await (await get(image.url)).arrayBuffer()), original);
  const info = await sharp(Buffer.from(await (await get(image.url + "?w=128")).arrayBuffer())).metadata();
  assert.equal(info.width, 128);
  assert.equal(info.hasAlpha, true);
});
