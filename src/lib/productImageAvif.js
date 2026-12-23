/**
 * Product images are stored as AVIF. /api/upload converts them before they reach
 * ImageKit, by folder: main image and gallery (`product`), variant value images
 * (`product/variant-values`) and standalone variants (`products/variants`).
 * `product-reviews` and every other folder keep the original file.
 */
const PRODUCT_IMAGE_FOLDER = /^products?(\/|$)/;

// Tuned on real photos: products on white end up around 15-30KB, a busy 766KB photo at 28KB.
// The product page shows at most 600px wide, so 1400px still leaves room for the zoom viewer.
// The cap also protects the host: a 24MP photo at full size took ~900MB of RAM to encode.
const MAX_SIDE = 1400;
const AVIF_OPTIONS = { quality: 40, effort: 4, chromaSubsampling: "4:2:0" };
const MAX_INPUT_PIXELS = 100_000_000;

export const isProductImageFolder = (folder) => typeof folder === "string" && PRODUCT_IMAGE_FOLDER.test(folder);

/**
 * → { buffer, fileName }. SVG (vector) and AVIF come back untouched; an unreadable
 * file throws a 415 with a message for the admin.
 */
export async function toProductAvif(buffer, fileName) {
  // Loaded here, not at the top: receipts and tickets use the same route and don't need sharp.
  const { default: sharp } = await import("sharp");
  // The host reports 31 CPUs but has little RAM, and every encoder thread costs memory.
  sharp.concurrency(2);

  try {
    const image = sharp(buffer, { limitInputPixels: MAX_INPUT_PIXELS });
    const { format, compression } = await image.metadata();
    if (format === "svg" || compression === "av1") return { buffer, fileName };

    const avif = await image
      .autoOrient() // phone photos keep their rotation in EXIF, which the output drops
      .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: "inside", withoutEnlargement: true })
      .avif(AVIF_OPTIONS)
      .toBuffer();
    return { buffer: avif, fileName: `${(fileName || "image").replace(/\.[^.]*$/, "")}.avif` };
  } catch (error) {
    console.error("AVIF CONVERSION FAILED:", error);
    throw Object.assign(new Error("تبدیل تصویر به AVIF ناموفق بود؛ فایل خراب است یا ابعاد آن بیش از حد بزرگ است"), { status: 415 });
  }
}
