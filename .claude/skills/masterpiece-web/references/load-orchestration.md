# Load orchestration — zero pop-in

Goal: from the first pixel to the last, the visitor never sees unstyled, unsized, half-built or shifting content. The page appears once, in order, and then the intro plays.

## Contents
1. Why pop-in happens
2. Head order (copy this)
3. Gating without risk (html.js, failsafe, rel=expect)
4. Fonts
5. Images, video, embeds
6. Intro choreography
7. LCP-safe animation rules
8. Preloader (usually: don't)
9. Skeletons and async content
10. Shopify / WordPress / frameworks
11. Verify

## 1. Why pop-in happens
| Symptom | Cause | Fix |
|---|---|---|
| Unstyled flash | CSS arrives after HTML paints | inline critical CSS; stylesheets in head, not body; `rel=expect` |
| Text re-flows | web font swaps in with different metrics | preload + `size-adjust` fallback (§4) |
| Content jumps down | images/embeds without reserved space | width+height / `aspect-ratio` on everything (§5) |
| Page "builds" in pieces | JS renders content after load | render server-side / static; gate with skeleton; stage the intro |
| Menu/hero shifts | JS adds classes that change size | change only transform/opacity after load, never size |
| Late widgets | chat, cookie banner, ads | reserve their space or position them `fixed` with transform entrance |

## 2. Head order (copy this)
Order matters — the browser discovers and prioritises in document order. `assets/starter/index.html` is a working copy.
1. `<meta charset>` then `<meta viewport content="width=device-width,initial-scale=1,viewport-fit=cover">`
2. `<title>`, description, canonical, Open Graph
3. Inline `native-hooks.js` (tiny; adds `html.js`, failsafe, transition hooks). Loaded as a plain script in the starter; inlining it saves a request.
4. `<link rel="expect" href="#main" blocking="render">` — needs `<main id="main">` in the body
5. `<link rel="preload" as="font" type="font/woff2" crossorigin>` for 1–2 fonts only
6. Critical CSS inline (layout of the first screen + `:root{--mw-bg:…}` + `html{background:var(--mw-bg)}`)
7. `motion-tokens.css`, `base-motion.css`, `transitions.css`, then the site CSS
8. `<script defer>` for `motion.js` and `transitions.js` (never render-blocking)

## 3. Gating without risk
- **Everything that hides content is scoped to `html.js`.** No JS → the class never exists → everything is visible. This is the whole no-JS story.
- **Failsafe:** `native-hooks.js` starts a 2.5 s timer that adds `html.mw-failsafe`; CSS then forces every gated element visible. `motion.js` clears the timer when it is ready. A broken script can never leave a blank page.
- **Ready condition** (`MW.ready()`): fonts loaded + LCP image decoded + (native transitions) transition ready, capped at 1 s. Only then does `html.mw-ready` start the intro.
- **`rel=expect` + `blocking=render`** makes supporting browsers hold the first paint until `#main` is parsed, so users never see the shell without its content. It is progressive enhancement: unsupported browsers ignore it. Only block on content that arrives quickly (never on something that waits for a slow API), because a blocked render is a blank screen.

## 4. Fonts
```css
@font-face{font-family:"Inter";src:url(/fonts/Inter-var.woff2) format("woff2");font-weight:100 900;font-display:swap}
@font-face{font-family:"Inter Fallback";src:local("Arial");size-adjust:107.1%;ascent-override:90.2%;descent-override:22.5%;line-gap-override:0%}
body{font-family:"Inter","Inter Fallback",system-ui,sans-serif}
```
- Preload only the files used above the fold; subset to the scripts the site needs; WOFF2 only; self-host.
- The override values above suit Inter against Arial. Compute them for any font (capsize, fontaine, or the Next.js `next/font` output) so the swap changes nothing visible.
- Never `font-display:block` for body text.

## 5. Images, video, embeds
- Every `<img>`, `<video>`, `<iframe>` has `width`+`height` attributes (or CSS `aspect-ratio`). This single rule removes most layout shift.
- LCP/hero image: `fetchpriority="high"`, `loading="eager"`, `decoding="async"`, never `class="mw-img"`.
- Everything else: `loading="lazy" decoding="async"` and `class="mw-img"` for the fade-in (needs motion.js).
- Responsive `srcset` + `sizes`; AVIF/WebP with fallback via `<picture>`. Give the container a dominant-colour background so the space never looks empty.
- Embeds (maps, YouTube, widgets): wrap in an `aspect-ratio` box; load on interaction (facade) when heavy.

## 6. Intro choreography
One continuous sequence, never everything at once. Times are from `html.mw-ready`; tokens scale them per personality.
| t (ms) | what | how |
|---|---|---|
| 0 | background / page colour already painted | `html{background:var(--mw-bg)}` |
| 80 | header | `data-intro="fade"` (or plain CSS transform) |
| 160–400 | hero headline, word by word | `data-split="words"` (stagger ≈ 0.6 × `--mw-stagger`) |
| 400 | sub-text | `data-intro` |
| 520 | CTA buttons | `data-intro` |
| 640 | hero media | `data-intro="scale"` (transform only — see §7) |
Total ≤ 1.2 s. Everything below the first screen uses scroll reveal instead of intro.

## 7. LCP-safe animation rules
Chrome ignores elements with `opacity:0` as LCP candidates, so a hero image or heading that fades in from 0 reports its LCP at the end of the fade.
- The LCP element animates with **transform/clip only** (scale 1.04→1, translate), never from opacity 0; or it stays static while neighbours animate.
- If the LCP element is the headline, keep `data-split` quick (≤ 700 ms) and measure; if LCP regresses past 2.5 s, make the headline static and animate the sub-text.
- Always run the live audit after adding intro motion; it reports LCP and which element it was.

## 8. Preloader (usually: don't)
A preloader hides a slow site; a fast site doesn't need one. Add one only for genuinely heavy experiences (WebGL, video hero, large sequences): show immediately, minimum visible 400 ms (no flash), hard cap 1.5 s (then reveal regardless), exit with a clip-path curtain (`inset(0)` → `inset(0 0 100% 0)`). Never fake progress.

## 9. Skeletons and async content
Content from an API gets a `.mw-skeleton` with the same dimensions as the final content, then a fade swap (`opacity` only). Never insert content that pushes siblings down.

## 10. Platforms
- **Shopify:** edit `layout/theme.liquid` head order; `{{ 'motion-tokens.css' | asset_url | stylesheet_tag }}`; add `width`/`height` via `image_tag`; theme sections re-render in the editor, so call `MW.init(section)` on `shopify:section:load`. Keep cart/checkout excluded from soft navigation (default skip list).
- **WordPress:** enqueue the assets in `functions.php` (`wp_enqueue_style/script` with `defer` strategy); put native-hooks in `wp_head` at priority 1; add body class `data-mw-auto` via `<html data-mw-auto>` for retrofit; exclude `/wp-admin`, `/cart`, `/checkout`, `/my-account` (default skip list). Page-builder pages often have their own animations — disable duplicates.
- **React / Next / Vue / Svelte / Astro:** same CSS; call `MW.init(container)` after route render (or port reveal to your component library); use the framework's view-transition hook (see page-transitions.md).

## 11. Verify
`python scripts/audit.py <file> --live <url>` → CLS must be 0 (≤ 0.01), LCP ≤ 2.5 s throttled, no element stuck hidden, no console errors. Also look at the saved frames. In Chrome DevTools: Performance → check "Layout Shifts" track; Rendering → "Layout Shift Regions" while reloading with Slow 4G.
