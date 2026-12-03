# Home lookbook stand — design

## Intent
A rotating "stand" of outfit photos under the home hero (like vegasmod.shop's lookbook). Each look can carry
product hotspots: clicking the front look draws lines from the garments out to glass product cards.

## Behaviour
- **Desktop:** models on an ellipse over a podium; rear ones smaller, blurred, darker. Arrows + dots below,
  autoplay. No text and no "buy this" pill under the model (user's choice).
- **Mobile (<768px):** three looks visible — centre large and sharp, sides smaller/back/blurred — on a lower
  podium. "Next" brings the right-hand look to the centre.
- **Hotspots:** closed by default. Click on the centre look toggles them. Opening = the line draws from the
  garment point, then the card unfolds at the end of the line; closing is the reverse. They close on slide
  change, click outside the slider+cards, or Esc. Autoplay pauses while open. Only the centre look ever has them.
- **Card (lookbook-only):** product name (→ product page), final price + struck-through base price on discount,
  then a horizontal row: «خرید» + cart icon (opens quick view) and an icon-only wishlist button. Glass style.

## Approach
One client component with a single rotation value animated by rAF; only the layout function changes by width
(ellipse on desktop, 3-up linear on mobile). Swiper has no 360° ellipse, and two components would duplicate the
hotspot logic.

## Data
`SiteSetting` key `home-lookbook`: `[{ image, hotspots: [{ x, y, dir, product }] }]` — x/y are % of the image,
`dir` ∈ up-right | up-left | down-right | down-left (fixed line length). Products load through
`buildSliderList` (public fields + listing prices). No new model.

## Admin
`/p-admin/admin-home/lookbook`: add/remove/reorder looks, upload transparent PNG, click the image to place a
point, pick a direction and a product. Permissions: `homeProductSliders.view/edit`.

## Home
`lookbook` section key placed after `hero` in `store.config.js → home.sections`.
