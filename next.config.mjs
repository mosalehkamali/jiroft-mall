import storeConfig from "./store.config.js";

// Fixed above-the-fold assets of the product page, announced in a response
// header so the browser fetches them while the HTML is still streaming. The
// font files are the local Vazirmatn of globals.css — only when no external
// font stylesheet replaces it. Fonts need anonymous CORS to reuse the same
// request as @font-face.
const productPagePreload = [
  ...(storeConfig.theme.fontStylesheet
    ? []
    : ["Regular", "Bold"].map(
        (w) => `</fonts/invoice/Vazirmatn-${w}.woff2>; rel=preload; as=font; type="font/woff2"; crossorigin=anonymous`,
      )),
  // The navbar's logo (the white one when the store has it) is what paints first.
  ...((storeConfig.brand.logoLight || storeConfig.brand.logo)
    ? [`<${storeConfig.brand.logoLight || storeConfig.brand.logo}>; rel=preload; as=image`]
    : []),
].join(", ");

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactCompiler: true,

  // Skip the build's type-check step. The project is mostly JS with `strict` off, so the check
  // finds next to nothing, and on Chabokan it pushed the build past the service's memory
  // ("Killed" at "Running TypeScript"). Only the tsconfig is still validated.
  typescript: { ignoreBuildErrors: true },

  // کش سمت‌کلاینت روتر: صفحاتی که یک‌بار بازدید/پری‌فچ شده‌اند تا این مدت
  // بدون درخواست مجدد به سرور نمایش داده می‌شوند (تجربه‌ی SPA و ناوبری آنی).
  //  - dynamic: صفحات داینامیک (لیست محصول، صفحات دسته/برند) ۳۰ ثانیه
  //  - static : صفحات ایستا/ISR تا ۳ دقیقه
  experimental: {
    // Build workers. Next defaults to (CPUs - 1); Chabokan reports 31 CPUs but far less RAM,
    // and the build was "Killed" at "Collecting page data using 31 workers".
    cpus: 2,
    // The middleware buffers request bodies and cuts them at 10MB by default, which broke
    // top-banner videos (up to 15MB, src/lib/topBanner.js) with a FormData parse error.
    // /api/upload still enforces its own per-type limits.
    proxyClientMaxBodySize: 16 * 1024 * 1024,
    staleTimes: {
      dynamic: 30,
      static: 180,
    },
  },

  // The magazine contains no server-rendered user data; Vercel's CDN may cache it.
  async headers() {
    return [
      ...(productPagePreload
        ? [{ source: "/products/:productSlug", headers: [{ key: "Link", value: productPagePreload }] }]
        : []),
      {
        source: "/content/:path*",
        headers: [
          { key: "Vercel-CDN-Cache-Control", value: "public, s-maxage=3600, stale-while-revalidate=86400" },
        ],
      },
    ];
  },

  // Add a client's own legacy-URL redirects here when migrating an old site.
  async redirects() {
    return [];
  },

  images: {
    // بهینه‌سازی تصاویر از طریق ImageKit انجام می‌شود (نه Image Optimization ورسل).
    // منطق در src/lib/imagekitLoader.js
    loader: "custom",
    loaderFile: "./src/lib/imagekitLoader.js",
    // تعداد سایزهای srcset محدود است تا ترنسفورم/بندویدثِ مصرفی کمتر شود.
    deviceSizes: [640, 828, 1200, 1920],
    imageSizes: [64, 128, 256, 384],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "ik.imagekit.io",
      },
    ],
  },
};

export default nextConfig;
