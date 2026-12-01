import test from "node:test";
import assert from "node:assert/strict";
import { EMPTY_TOP_BANNER, isTopBannerVideo, topBannerExtraUploadKind, validateTopBanner } from "../src/lib/topBanner.js";
import { resolveSiteSettingPermission } from "../src/lib/apiPermissions.js";

const banner = { enabled: true, image: "https://images.example/banner.gif", href: "/محصولات" };

test("top banner accepts animated media, videos, internal routes, HTTPS destinations and no link", () => {
  for (const value of [EMPTY_TOP_BANNER, banner, { ...banner, href: "https://example.com/sale" }, { ...banner, enabled: false },
    { ...banner, href: "" }, { ...banner, image: "https://ik.imagekit.io/s/store-top-banner/promo_x1.mp4" },
    { ...banner, mobileImage: "" }, { ...banner, mobileImage: "https://images.example/m.webm" }])
    assert.equal(validateTopBanner(value), "", JSON.stringify(value));
});

test("an active banner needs media, and a link (when given) must be safe", () => {
  for (const value of [null, { ...banner, image: "" }, { ...banner, href: "//example.com" }, { ...banner, href: "javascript:void(0)" },
    { ...banner, image: "data:image/png;base64,AAAA" }, { ...banner, enabled: "true" }, { ...banner, href: undefined },
    { ...banner, mobileImage: 5 }, { ...banner, mobileImage: "javascript:alert(1)" }])
    assert.ok(validateTopBanner(value), JSON.stringify(value));
});

test("video banners are recognised by their file extension only", () => {
  assert.equal(isTopBannerVideo("https://ik.imagekit.io/s/b/promo_x1.mp4"), true);
  assert.equal(isTopBannerVideo("https://ik.imagekit.io/s/b/promo.WEBM?tr=orig-true"), true);
  for (const url of ["https://ik.imagekit.io/s/b/promo.gif", "https://x/a.mp4.png", "", undefined, "not a url"])
    assert.equal(isTopBannerVideo(url), false, String(url));
});

test("the banner folder additionally accepts GIF, MP4 and WebM, by type or name", () => {
  assert.equal(topBannerExtraUploadKind({ type: "image/gif", name: "a.gif" }), "gif");
  assert.equal(topBannerExtraUploadKind({ type: "video/mp4", name: "a.mp4" }), "video");
  assert.equal(topBannerExtraUploadKind({ type: "", name: "clip.webm" }), "video");
  for (const file of [{ type: "video/quicktime", name: "a.mov" }, { type: "text/html", name: "a.html" }, {}])
    assert.equal(topBannerExtraUploadKind(file), null, JSON.stringify(file));
});

test("top banner settings use the existing banner view and edit permissions", () => {
  for (const action of ["view", "edit"])
    assert.deepEqual(resolveSiteSettingPermission("store_top_banner", action).permissions, ["homeBanners." + action]);
});
