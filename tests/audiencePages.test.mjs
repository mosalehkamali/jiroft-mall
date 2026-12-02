// npm test -- audiencePages
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { AUDIENCE_PAGES, audiencePageBySlug, audiencePagePath, TARGET_AUDIENCE } from "../utils/targetAudience.js";
import { BROCHURE_OWNERS, brochurePublicPath } from "../src/lib/brochureOwners.js";
import { FEATURES } from "../src/lib/features.js";
import { canAccessAdminRoute } from "../src/lib/permissions.js";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("one page per filterable audience; unisex has none", () => {
  assert.deepEqual(AUDIENCE_PAGES.map((p) => p.audience), [TARGET_AUDIENCE.MEN, TARGET_AUDIENCE.WOMEN, TARGET_AUDIENCE.KIDS]);
  assert.equal(audiencePagePath("مردانه"), "/audience/men");
  assert.equal(audiencePagePath("بچگانه"), "/audience/kids");
  assert.equal(audiencePagePath("یونی سکس"), null);
  assert.equal(audiencePagePath(null), null);
  assert.equal(audiencePageBySlug("unisex"), null);
});

test("the audience brochure is the shared brochure system, linked to its own URL", () => {
  assert.equal(BROCHURE_OWNERS.audience.api("men"), "/api/audience-pages/men/brochure");
  assert.equal(brochurePublicPath("audience", "women"), "/audience/women");
  assert.equal(brochurePublicPath("brand", "wilson"), "/wilson", "brand/sport URLs unchanged");
  assert.ok(canAccessAdminRoute(["audiencePages.edit"], BROCHURE_OWNERS.audience.editor("men")));
  assert.ok(canAccessAdminRoute(["audiencePages.edit"], BROCHURE_OWNERS.audience.preview("men")));
  assert.ok(!canAccessAdminRoute(["pages.edit"], BROCHURE_OWNERS.audience.editor("men")));
});

test("pages, API and permissions disappear with features.targetAudience", () => {
  const def = FEATURES.targetAudience;
  for (const path of ["/audience", "/api/audience-pages", "/p-admin/admin-pages/audience"]) assert.ok(def.paths.includes(path));
  assert.ok(def.modules.includes("audiencePages"));
});

test("the listing stays inside the audience, and the navbar links each tab to its page", async () => {
  const page = await read("../src/app/(Site)/audience/[slug]/page.jsx");
  assert.match(page, /getPublishedAudienceBrochure/);
  assert.match(page, /listingFilter=\{\{ targetAudience: page\.audience \}\}/, "deferred pages must keep the audience filter");
  const client = await read("../src/components/templates/products/ProductListClient.jsx");
  assert.match(client, /useDeferredProducts\(\s*initialProducts,\s*totalResults,\s*listingFilter,/);
  const navbar = await read("../src/components/features/navbar/Navbar.js");
  assert.match(navbar, /audiencePagePath\(audience\)/);
  assert.equal(navbar.match(/<AudienceProductsLink /g)?.length, 2, "both drawers");
});
