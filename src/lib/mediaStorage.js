import { randomBytes } from "node:crypto";
import { Readable } from "node:stream";
import { finished } from "node:stream/promises";
import mongoose from "mongoose";
import sharp from "sharp";

const { GridFSBucket, ObjectId } = mongoose.mongo;
const types = {
  jpg: "image/jpeg", png: "image/png", webp: "image/webp", avif: "image/avif",
  svg: "image/svg+xml", gif: "image/gif", mp4: "video/mp4", webm: "video/webm",
  pdf: "application/pdf",
};

export function uploadExtension(file) {
  const mime = file.type === "image/jpg" ? "image/jpeg" : file.type;
  const ext = file.name?.split(".").pop()?.toLowerCase().replace(/^jpeg$/, "jpg");
  if (ext === "pdf") return ext;
  return Object.keys(types).find(key => types[key] === mime) ||
    (Object.hasOwn(types, ext) ? ext : null);
}

export async function storeMedia(db, buffer, filename, ext, metadata) {
  const bucket = new GridFSBucket(db, { bucketName: "media" });
  // Opaque identifiers also keep unrelated uploads from being enumerable by timestamp.
  const id = new ObjectId(randomBytes(12));
  const stream = bucket.openUploadStreamWithId(id, filename, {
    metadata: { ...metadata, ext, contentType: types[ext] },
  });
  const done = finished(stream);
  stream.end(buffer);
  await done;
  return { publicId: String(id), url: `/api/media/${id}.${ext}` };
}

export function parseRange(header, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header);
  if (!match || !size) return null;
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
  return start <= end ? { start, end } : null;
}

export async function serveMedia(db, request, name, pdf = false) {
  const match = /^([a-f0-9]{24})\.([a-z0-9]+)$/.exec(name);
  if (!match || !Object.hasOwn(types, match[2]) || (match[2] === "pdf") !== pdf)
    return new Response(null, { status: 404 });
  const [, id, ext] = match;
  const bucket = new GridFSBucket(db, { bucketName: "media" });
  const _id = new ObjectId(id);
  const file = await db.collection("media.files").findOne({ _id, "metadata.ext": ext });
  if (!file) return new Response(null, { status: 404 });
  const headers = new Headers({
    "Content-Type": types[ext],
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": pdf ? "private, no-store" : "public, max-age=31536000, immutable",
    "Content-Disposition": "inline",
  });
  if (ext === "svg") headers.set("Content-Security-Policy", "sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src data:");
  const params = new URL(request.url).searchParams;
  const width = Number(params.get("w"));
  if (["jpg","png","avif","webp"].includes(ext) &&
      [64,128,256,384,640,828,1080,1200,1920].includes(width)) {
    const quality = Number(params.get("q")) === 85 ? 85 : 80;
    const chunks = [];
    for await (const chunk of bucket.openDownloadStream(_id)) chunks.push(chunk);
    const original = Buffer.concat(chunks);
    let body = original;
    try {
      const image = sharp(original, { limitInputPixels: 40000000 });
      const info = await image.metadata();
      if (info.width > width && !(info.pages > 1)) {
        const scaled = await image.rotate().resize({ width, withoutEnlargement: true }).webp({ quality }).toBuffer();
        if (scaled.length < original.length) {
          body = scaled;
          headers.set("Content-Type", "image/webp");
        }
      }
    } catch {
      // Unsupported or oversized input can still be displayed by the browser.
    }
    headers.set("Content-Length", String(body.length));
    return new Response(request.method === "HEAD" ? null : body, { headers });
  }

  headers.set("Accept-Ranges", "bytes");
  const range = request.headers.get("range");
  const part = range && parseRange(range, file.length);
  if (range && !part)
    return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${file.length}` } });
  if (part) headers.set("Content-Range", `bytes ${part.start}-${part.end}/${file.length}`);
  headers.set("Content-Length", String(part ? part.end - part.start + 1 : file.length));
  const options = part ? { start: part.start, end: part.end + 1 } : {};
  const body = request.method === "HEAD" ? null : Readable.toWeb(bucket.openDownloadStream(_id, options));
  return new Response(body, { headers, status: part ? 206 : 200 });
}
