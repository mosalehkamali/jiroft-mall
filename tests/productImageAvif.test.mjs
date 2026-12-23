/**
 * Product images become AVIF on upload — through the real /api/upload route; only the session
 * and ImageKit are stubbed.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import sharp from "sharp";

const uploads = (globalThis.__uploads = []);
const stub = (code) => `data:text/javascript,${encodeURIComponent(code)}`;
const STUBS = {
  "next/headers": stub("export const cookies = async () => ({ get: () => ({ value: 't' }) });"),
  "next/server": stub("export const NextResponse = Response;"),
  "base/utils/auth": stub("export const verifyToken = () => ({ id: 1 });"),
  "@/lib/imagekit": stub(
    "export const getImageKit = () => ({ upload: async (f) => { globalThis.__uploads.push(f); return { url: 'https://ik/' + f.fileName, fileId: 'x' }; } });",
  ),
};
registerHooks({
  resolve: (specifier, context, next) =>
    STUBS[specifier] ? { url: STUBS[specifier], shortCircuit: true } : next(specifier, context),
});
const { POST } = await import("../src/app/api/upload/route.js");

const picture = (width, height, channels = 3) =>
  sharp({ create: { width, height, channels, background: channels === 4 ? { r: 200, g: 0, b: 0, alpha: 0 } : "#c33" } });

async function send(buffer, name, type, folder) {
  uploads.length = 0;
  const body = new FormData();
  body.append("file", new File([buffer], name, { type }));
  if (folder) body.append("folder", folder);
  const res = await POST(new Request("http://localhost/api/upload", { method: "POST", body }));
  return { status: res.status, data: await res.json(), sent: uploads[0] };
}

test("main image, gallery and both variant folders are stored as AVIF", async () => {
  const jpg = await picture(60, 40).jpeg().toBuffer();
  for (const folder of ["product", "product/variant-values", "products/variants"]) {
    const { status, sent } = await send(jpg, "shoe.v2.JPG", "image/jpeg", folder);
    assert.equal(status, 200, folder);
    assert.equal(sent.fileName, "shoe.v2.avif");
    assert.equal(sent.folder, `/${folder}`);
    assert.equal((await sharp(sent.file).metadata()).compression, "av1");
  }
});

test("transparency survives, phone rotation is applied, huge photos are capped", async () => {
  const png = await send(await picture(50, 50, 4).png().toBuffer(), "a.png", "image/png", "product");
  assert.equal((await sharp(png.sent.file).metadata()).hasAlpha, true);

  const rotated = await picture(60, 40).withMetadata({ orientation: 6 }).jpeg().toBuffer();
  const phone = await sharp((await send(rotated, "a.jpg", "image/jpeg", "product")).sent.file).metadata();
  assert.deepEqual([phone.width, phone.height], [40, 60]);

  const big = await sharp((await send(await picture(3000, 1500).jpeg().toBuffer(), "a.jpg", "image/jpeg", "product")).sent.file).metadata();
  assert.deepEqual([big.width, big.height], [2560, 1280]);
});

test("SVG, AVIF and every other folder are stored untouched", async () => {
  const jpg = await picture(20, 20).jpeg().toBuffer();
  const avif = await picture(20, 20).avif().toBuffer();
  const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>');
  for (const [buffer, name, type, folder] of [
    [svg, "i.svg", "image/svg+xml", "product"],
    [avif, "i.avif", "image/avif", "product"],
    [jpg, "i.jpg", "image/jpeg", "product-reviews"],
    [jpg, "i.jpg", "image/jpeg", "receipts"],
    [jpg, "i.jpg", "image/jpeg", undefined],
  ]) {
    const { sent } = await send(buffer, name, type, folder);
    assert.equal(sent.fileName, name);
    assert.ok(buffer.equals(sent.file), `${name} in ${folder}`);
  }
});

test("a broken picture is refused and nothing is stored", async (t) => {
  t.mock.method(console, "error", () => {});
  const { status, data, sent } = await send(Buffer.from("not a picture"), "a.jpg", "image/jpeg", "product");
  assert.equal(status, 415);
  assert.match(data.error, /AVIF/);
  assert.equal(sent, undefined);
});
