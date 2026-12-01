import test from "node:test";
import assert from "node:assert/strict";
import { isVideoFile, isVideoUrl } from "../src/lib/mediaVideo.js";
import { isTopBannerVideo, TOP_BANNER_VIDEO_MAX_BYTES } from "../src/lib/topBanner.js";
import { VIDEO_MAX_BYTES } from "../src/lib/mediaVideo.js";

test("a stored URL is a video only by its .mp4 / .webm path", () => {
  for (const url of ["https://ik.imagekit.io/s/slides/hero_x1.mp4", "https://ik.imagekit.io/s/slides/hero.WebM?tr=orig-true"])
    assert.equal(isVideoUrl(url), true, url);
  for (const url of ["https://ik.imagekit.io/s/slides/hero.jpg", "https://x/a.mp4.png", "https://x/?f=a.mp4", "", null, "a.mp4"])
    assert.equal(isVideoUrl(url), false, String(url));
});

test("an upload is a video by type, or by name when the type is empty", () => {
  assert.equal(isVideoFile({ type: "video/mp4", name: "x" }), true);
  assert.equal(isVideoFile({ type: "video/webm", name: "x" }), true);
  assert.equal(isVideoFile({ type: "", name: "clip.MP4" }), true);
  for (const file of [{ type: "video/quicktime", name: "a.mov" }, { type: "image/png", name: "a.png" }, {}])
    assert.equal(isVideoFile(file), false, JSON.stringify(file));
});

test("the top banner uses the same video rules", () => {
  assert.equal(isTopBannerVideo, isVideoUrl);
  assert.equal(TOP_BANNER_VIDEO_MAX_BYTES, VIDEO_MAX_BYTES);
});
