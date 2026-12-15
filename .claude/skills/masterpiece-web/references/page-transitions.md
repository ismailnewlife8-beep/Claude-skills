# Page transitions — the 3-tier engine

Goal: moving between pages feels like one continuous app: nothing blank, nothing white, the old page leaves while the new one arrives, shared elements travel, back/forward reverse, and it never makes navigation slower.

## Contents
1. Choose the tier
2. Tier 1 — native cross-document View Transitions
3. Tier 2 — soft navigation (`transitions.js`)
4. Tier 3 — frameworks
5. Style library
6. Shared-element morph
7. Choreography rules
8. Exclusions and safety
9. Troubleshooting

## 1. Choose the tier
| Situation | Use |
|---|---|
| Static / multi-page site, any CMS | Tier 1 (CSS + native-hooks) **and** Tier 2 loaded as the fallback. `transitions.js` auto-detects: native where supported, soft elsewhere |
| Browser lacks cross-document transitions (check `'CSSViewTransitionRule' in window`) | Tier 2 does the work automatically |
| SPA / framework router | Tier 3 |
| Theme where page scripts break on soft navigation | Force native only: `<html data-mw-nav="native">` (unsupported browsers then simply navigate normally — still fine) |
Browser support moves quickly. As of late 2026 cross-document transitions ship in Chrome/Edge 126+ and Safari 18.2+, with Firefox only partial — verify at caniuse before promising anything for a specific browser. That uncertainty is why Tier 2 exists.

## 2. Tier 1 — native
Needs on **every** page: `@view-transition{navigation:auto}` (in `transitions.css`), same origin, and the hooks in `native-hooks.js` for direction and shared elements. Notes:
- Both pages must opt in; the transition is skipped if the new page takes longer than ~4 s.
- `pageswap` (old page) and `pagereveal` (new page) add a type `forwards` / `backwards` / `none`; CSS reacts with `html:active-view-transition-type(backwards)`.
- `rel=expect blocking=render` + speculation rules (`prefetch`, or `prerender` via `MW.config.prerender = true`) make the next page ready before the click. Prerender runs the page's scripts early — only enable it when analytics and side effects are safe.
- Elements with their own `view-transition-name` are captured separately; the header uses this to stay still.

## 3. Tier 2 — soft navigation
`transitions.js` intercepts same-origin clicks, fetches the next page (prefetched on hover / touchstart / focus, cached 30 s), waits for any new stylesheets, then swaps `<main>` inside `document.startViewTransition()`; where that does not exist it runs a clip-path curtain (cover → swap → reveal). It also: updates title, meta, canonical, JSON-LD, `lang`, body class, `aria-current`; restores scroll on back/forward; moves focus to `<main>` and announces the title; shows a thin top bar if loading takes > 250 ms; and falls back to a normal navigation on any error or after 8 s, so it can never trap the user.
Requirements for the site:
- One swap container per page: `<main id="main" data-mw-main>`. Header and footer outside it persist.
- Page-specific scripts go **inside `<main>`** (they are re-executed) or listen to `document.addEventListener('mw:swap', e => …)`. Global scripts in head/footer run once.
- Fire analytics page views from `mw:swap` (`e.detail.url`).
- Config: `window.MW.config = {main, mode, skip, prefetch, prerender, timeout, curtain, syncBodyClass}` before the script loads.
- Programmatic navigation: `MW.go('/path')`.
- Relative URLs inside swapped content are made absolute automatically (static sites in sub-folders work).

## 4. Tier 3 — frameworks
Same CSS (`transitions.css`, tokens). Use the framework's own hook, and verify the API against current docs because these move fast:
- **React Router:** `<Link viewTransition>` / `navigate(to,{viewTransition:true})`.
- **Next.js (App Router):** no stable built-in for route transitions across versions — check current docs for the experimental `viewTransition` option; otherwise wrap navigation with `document.startViewTransition` in a client link component.
- **SvelteKit:** `onNavigate(n => new Promise(res => document.startViewTransition(async () => { res(); await n.complete; })))`.
- **Astro:** the built-in client router component (`<ClientRouter />` in current versions).
- **Nuxt:** the `experimental.viewTransition` option; **Vue Router:** call `document.startViewTransition` in a navigation guard.
Give the router outlet a stable container and call `MW.init(container)` after each route render for reveals.

## 5. Style library — pick by site personality, set `<html data-vt="…">`
| data-vt | Feel | Best for | Notes |
|---|---|---|---|
| `rise` (default) | old page lifts and dims, new page rises and fades in | most sites, blogs, services | 300 ms out / 600 ms in |
| `fade` | pure crossfade | minimal, documentation | safest, cheapest |
| `slide` | horizontal push, reverses on back | apps, dashboards, step flows | direction-aware (needs `:active-view-transition-type`) |
| `curtain` | new page wipes up from the bottom | portfolios, agencies, launches | pair with `data-motion="luxury"` or `techy` |
| `zoom` | old scales up, new settles in | galleries, shops | pair with shared-element morph |
| `blur` | defocus → focus | luxury, product launches | most GPU-costly; avoid on large pages for low-end phones |
Timing comes from `--mw-vt-out` / `--mw-vt-in` (personalities adjust them). Mixed styles per route: set `data-vt` on `<html>` of the destination page.

## 6. Shared-element morph
1. Listing: put `data-mw-shared="key"` on the clickable element (thumbnail, title) inside the link.
2. Detail page: put the same `data-mw-shared="key"` plus `data-mw-shared-hero` on the matching element.
3. That's it. On click the thumbnail travels to the hero; on back the hero travels to the thumbnail (only when the target is on screen — otherwise it skips the morph gracefully).
Rules: one shared element per navigation; the key must be unique per item; do not set `view-transition-name` by hand on repeated items (names must be unique on the page at capture time).

## 7. Choreography rules
- Exit 250–350 ms (ease-in), enter 500–700 ms (ease-out), overlapped ≈ 30–50 %.
- **Never a blank frame:** the old page stays opaque until the new page covers it; `html{background:var(--mw-bg)}` removes the white flash.
- Header/footer chrome never re-animates; only content travels.
- After the transition the new page's intro/reveals run (they start from `mw-ready` / observers, tied to `viewTransition.ready` in native mode).
- Total perceived wait stays under ~900 ms; a transition must never delay the click response — start immediately.
- Back/forward are not "special": they must reverse direction and restore scroll.

## 8. Exclusions and safety
Never intercept: modified clicks (ctrl/cmd/shift/alt), middle click, `target=_blank`, `download`, external origins, `mailto:`/`tel:`, file extensions (pdf, zip, images, media), same-page anchors, `[data-mw-skip]`, and the configured skip paths (cart, checkout, account, login, admin). Forms submit normally. Pages that depend on global per-page `<head>` scripts should use `data-mw-nav="native"` instead of soft navigation.

## 9. Troubleshooting
| Problem | Cause / fix |
|---|---|
| No transition at all | `@view-transition` missing on one of the two pages; cross-origin; navigation > 4 s; browser unsupported (Tier 2 should run) |
| Duplicate `view-transition-name` error / skipped | the same name on two visible elements; shared names only via data attributes |
| White flash | page background not set on `html`; set `--mw-bg` |
| Header jitters | header height differs per page; keep it constant or remove its name |
| Scroll jumps after back | `history.scrollRestoration` is managed by transitions.js (soft); for native keep default |
| Soft nav breaks a plugin | add `data-mw-skip` to those links or force `data-mw-nav="native"` |
| Intro plays twice | reveals both on `<main>` and a page-builder animation; keep one system |
