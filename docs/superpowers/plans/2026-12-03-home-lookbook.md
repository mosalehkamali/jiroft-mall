# Home lookbook stand — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A rotating lookbook stand under the home hero with per-look product hotspots.
**Architecture:** One `SiteSetting` key holds the looks; a cached service resolves hotspot products through
`buildSliderList`; one client component animates a single rotation value with rAF and lays items out by mode.
**Tech Stack:** Next 16, React 19 (compiler), Mongoose, Tailwind v4, node:test.
**Spec:** `docs/superpowers/specs/2026-12-03-home-lookbook-design.md`

## Global Constraints
- SiteSetting key `home_lookbook`; section key `lookbook`, right after `hero`.
- Permissions `homeProductSliders.view` (GET) / `homeProductSliders.edit` (PUT).
- Hotspot `dir` ∈ `up-right | up-left | down-right | down-left`; `x`,`y` ∈ [0,100].
- Products leave the server only through `buildSliderList` (public fields + listing prices).
- Colours via `var(--color-*)`; RTL; no new dependency.

## Review Focus
- A hotspot whose product was deleted/deactivated → hotspot dropped, look still shows.
- A look with no image → dropped; zero looks → section renders nothing.
- One or two looks → mobile layout must not show the same look on both sides.
- Card near the stage edge → card clamped inside, line re-aimed at the clamped corner.
- Tooltips open + resize/slide change/outside click/Esc → closed, autoplay resumes.

### Task 1: Pure helpers — `src/lib/homeLookbook.js`
- Produces: `HOME_LOOKBOOK_KEY`, `HOTSPOT_DIRS`, `sanitizeLookbook(raw) -> { slides, productIds }`,
  `wrapOffset(index, rotation, n) -> number in [-n/2, n/2)`, `lookbookLayout(offset, n, mobile) -> { x, y, scale, blur, brightness, z, opacity }`.
- Test `tests/homeLookbook.test.mjs`: sanitizer clamps/drops; wrapOffset wraps; front item is scale 1/blur 0;
  mobile ±1 sit on opposite sides; with n=2 mobile shows no duplicate.

### Task 2: Service + admin API
- `services/homeLookbook.service.js` → `getHomeLookbook()` (unstable_cache, tags `products`, `home-lookbook`).
- `src/app/api/admin/home-lookbook/route.js` GET/PUT; register in `apiPermissions.js` + `permissions.js` module `api`.
- Export `buildSliderList` from `services/product.service.js`.

### Task 3: Admin editor — `/p-admin/admin-home/lookbook`
- Page + `components/admin/home/LookbookEditor.jsx`; card on the admin pages hub; route permission entry.

### Task 4: Storefront — `components/features/lookbook/`
- `Lookbook.jsx` (stage, rotation, nav, autoplay, swipe), `LookbookHotspots.jsx` (lines + glass cards),
  CSS in `storefront.css`; section in `page.js`; `store.config.js` sections.

### Task 5: Verify desktop + mobile in the browser; CLAUDE.md note.
