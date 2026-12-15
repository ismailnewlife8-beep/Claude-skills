---
name: masterpiece-web
description: Turns any website into a masterpiece — Lighthouse-grade fast and SEO-ready, with zero pop-in on load, smooth page-to-page transitions, and polished animation on every element and state (buttons, cards, forms, menus, modals, images, text). Use this skill whenever the user asks to build, redesign, improve, polish, speed up, animate or "make premium / smooth / modern / alive" any website, landing page, portfolio, online store, dashboard, blog, Shopify or WordPress theme, or web app — even if they never say "animation" or "transition". Also use it when a site loads in pieces, jumps or shifts while loading, flashes white between pages, opens before it has adjusted, has animations in some places but not others, or scores badly on Lighthouse or Core Web Vitals.
---

# Masterpiece Web

Take a website from "works" to "masterpiece": it loads as one calm, finished piece, moves between pages like a native app, and every element that appears, changes or disappears does so with the same deliberate rhythm — while staying fast, accessible and SEO-ready. Motion on a slow or shifting site feels worse than no motion, and speed without motion feels flat, so the pillars below are always delivered together.

## The six pillars

1. **Zero pop-in.** No unstyled flash, no reflow, no content that "builds itself" after the page opens. Reserved space, preloaded and metric-matched fonts, gated reveals with a failsafe, and a choreographed intro. → `references/load-orchestration.md`
2. **Seamless page transitions.** Native cross-document View Transitions where supported, soft-navigation fallback everywhere else, direction-aware, shared-element morphs, never a blank or white frame. → `references/page-transitions.md`
3. **No corner left behind.** Every page, section, component and state is covered and uses the same motion tokens, so the whole site shares one rhythm. → `references/animation-coverage-map.md`, `references/motion-tokens.md`
4. **Fast by construction.** Compositor-only animation, CSS-first, tiny JS, Lighthouse ≥ 95, CLS 0. → `references/performance-seo.md`
5. **SEO-ready.** Semantic HTML, metadata, structured data; motion never hides content from crawlers. → `references/performance-seo.md`
6. **Inclusive and resilient.** Reduced motion, no-JS, keyboard, touch, failsafes. → `references/accessibility-fallbacks.md`

Read only the reference you need for the phase you are in; each is short.

## What is bundled

```
assets/
  motion-tokens.css   durations, easings, distances + 5 personalities + reduced-motion collapse
  base-motion.css     reveal, intro, split text, scroll-driven, header, links, buttons, cards,
                      forms, modal/drawer/popover enter+exit, toast, skeleton, accordion,
                      marquee, retrofit mode, reduced motion
  transitions.css     page-transition styles: rise · fade · slide · curtain · zoom · blur + shared element
  native-hooks.js     tiny head script: html.js, failsafe timer, direction + shared-element hooks
  motion.js           ready gate, reveal observer, split text, counters, magnetic, ripple, header,
                      accordion, toast, retrofit auto-tagging   (≈ 6 KB)
  transitions.js      native-mode speculation rules + soft-navigation engine with curtain fallback (≈ 6 KB)
  starter/            two-page demo wiring everything together — copy its <head> order
scripts/audit.py      static + live (Playwright) audit: pop-in, CLS/LCP, coverage, SEO, transition frames
references/           six focused guides
```
Copy the assets into the project (keep file names), link them, and customise tokens — do not rewrite the engine unless a real requirement forces it. If the project already has its own animation system, extend or replace deliberately; never run two competing systems.

## Workflow

Work through the phases in order. Say briefly what you are doing at each one.

### Phase 0 — Audit before touching anything
1. Identify the stack (static HTML, WordPress, Shopify, React/Next/Vue/Svelte/Astro, other) and which files control `<head>`, layout, CSS and routing.
2. Inventory every page template, section, component and state (hover, loading, empty, error, open/closed). Run `python scripts/audit.py <html file or dir>` for a baseline; add `--live <url>` when the site can be served locally.
3. Note concrete pop-in causes (late CSS, fonts, images without size, JS-rendered content, widgets), existing animations (keep what is good, unify what is inconsistent), and the Lighthouse/CLS/LCP baseline if measurable.
4. For a brand-new site, plan the page list and components first, then build everything with the system from the start.

### Phase 1 — Motion personality and tokens
Choose one personality (`elegant · playful · techy · luxury · minimal`) from the brand and content; if it is unclear, pick the best fit and state why in one line. Set it on `<html data-motion="…">`, set `--mw-bg` to the real page background, and pick the page-transition style with `<html data-vt="…">` (see the style table in `references/page-transitions.md`). All later animation uses tokens only.

### Phase 2 — Load orchestration (zero pop-in)
Follow `references/load-orchestration.md`: head order, inline critical CSS, `rel=expect`, font preload + fallback metrics, width/height on all media, `html.js` gating with the failsafe, a choreographed hero intro (`data-intro`, `data-split`), skeletons for async content. Keep the LCP element out of opacity-from-zero animations. Do **not** add a preloader unless the site is genuinely heavy.

### Phase 3 — Page transitions
Follow `references/page-transitions.md`. Multi-page sites: Tier 1 native + `transitions.js` as automatic fallback. SPAs: Tier 3 with the framework hook. Add `data-mw-main` to the swap container, `data-mw-shared` pairs for listing → detail, exclusions for cart/checkout/admin. Back/forward must reverse and restore scroll.

### Phase 4 — Coverage pass ("no corner left behind")
Walk the checklist in `references/animation-coverage-map.md` against the Phase 0 inventory and fill every gap with the existing recipes. Every interactive element gets idle/hover/focus-visible/pressed/disabled/loading; every container that appears gets enter and exit; every async region gets skeleton/success/empty/error. Existing sites with many templates: start with `<html data-mw-auto>` (retrofit mode auto-tags reveal targets and gives buttons/links baseline states without touching markup), then hand-tune hero, header, cards, forms and overlays.

### Phase 5 — QA (do not skip)
1. `python scripts/audit.py <dir>` → fix every FAIL, review WARNs.
2. If the site can be served: `python scripts/audit.py <file> --live <url> --out mw-audit` → CLS ≤ 0.01, LCP ≤ 2.5 s throttled, nothing stuck hidden, no console errors; **view the saved `nav-*.png` frames** and confirm none is blank, white or half-built.
3. Manually reason through: reduced motion, JavaScript disabled, keyboard path, touch (no hover-only), back/forward, slow network (transition bar, fallback to normal navigation).
4. If Playwright or a browser is not available, say so, run the static audit, and give the user the exact commands to run the live check themselves. Never claim measured scores you did not measure.

### Phase 6 — Report
Reply in the user's language, short and concrete (see "Reply format"). Offer one next step, not five.

## Markup contract (what the bundled code understands)

| Hook | Effect |
|---|---|
| `<html data-motion="elegant\|playful\|techy\|luxury\|minimal">` | personality tokens |
| `<html data-vt="rise\|fade\|slide\|curtain\|zoom\|blur">` | page-transition style (default rise) |
| `<html data-mw-nav="auto\|soft\|native\|off">` | navigation engine mode (default auto) |
| `<html data-mw-auto>` | retrofit mode for existing sites |
| `data-intro` (`="fade\|scale\|hero"`, `data-intro-i="n"`) | CSS-only page-load entrance, ordered by DOM |
| `data-reveal` (`="left\|right\|down\|fade\|scale\|blur\|clip"`) | scroll reveal; gate is released after it plays |
| `data-reveal-group` (value = variant) on a parent | children reveal with batch stagger |
| `data-split="words\|chars"` | split-text headline reveal (screen-reader copy kept) |
| `data-count="1200"` + `data-count-prefix/suffix` | counter; final number stays in the HTML |
| `data-parallax` (optional value in px) | scroll-driven parallax (CSS, small amplitude) |
| `data-magnetic` | magnetic hover on fine pointers; use on one CTA at most |
| `data-header` (+ `data-header-hide`) | shrink/blur on scroll, hide on scroll down |
| `data-collapse` + `aria-controls` → `.mw-collapse` | accordion |
| `data-mw-shared="key"` (+ `data-mw-shared-hero` on the destination) | shared-element morph |
| `data-mw-main` · `data-mw-skip` | soft-nav swap container · never intercept |
| Classes `.mw-btn .mw-link .mw-card .mw-field .mw-img .mw-skeleton .mw-modal .mw-drawer .mw-pop .mw-toast .mw-progress .mw-marquee .mw-check .mw-shake .mw-media` | component states |
| JS: `MW.init(scope)` · `MW.ready()` · `MW.reveal(el)` · `MW.toast(text)` · `MW.go(url)` · event `mw:swap` | integration points |

Minimal page skeleton (full version in `assets/starter/index.html`):
```html
<html lang="…" data-motion="elegant" data-vt="rise">
<head> … <script src="native-hooks.js"></script>
  <link rel="expect" href="#main" blocking="render">
  <link rel="stylesheet" href="motion-tokens.css"> <link rel="stylesheet" href="base-motion.css">
  <link rel="stylesheet" href="transitions.css"> <link rel="stylesheet" href="site.css">
  <script src="motion.js" defer></script> <script src="transitions.js" defer></script></head>
<body> <header data-header data-header-hide>…</header>
  <main id="main" data-mw-main> <h1 data-split="words">…</h1> <p data-intro>…</p> … </main>
```

## Stack recipes
- **Static / custom HTML:** copy assets, follow the skeleton above.
- **WordPress / Shopify:** enqueue the assets in the theme, put the head order in place, use `data-mw-auto` for retrofit, exclude cart/checkout/account, re-run `MW.init(section)` when the theme re-renders sections. Details in `load-orchestration.md` §10.
- **React / Next / Vue / Svelte / Astro:** keep the CSS files; call `MW.init(container)` after route render or port the reveal logic into a component; use the framework's view-transition hook for navigation (`page-transitions.md` §4).
- **Existing site with a fixed visual identity:** keep colours, fonts and layout untouched; add motion only. Say what you left alone.

## Finish gate — do not report done until all are true
- [ ] No pop-in: images/embeds have dimensions, fonts are metric-matched, CLS ≈ 0 (measured, or explicitly "not measured")
- [ ] First paint is a finished page; the failsafe exists; no-JS shows everything
- [ ] Navigation between pages is smooth, direction-aware, never blank/white, with scroll restored on back
- [ ] Every content element and every interactive element is covered, or listed as "static on purpose"
- [ ] All durations/easings come from tokens; one personality across the site
- [ ] Reduced motion works; keyboard and touch work; focus is managed on soft navigation
- [ ] SEO basics present; content is real HTML; Lighthouse/CWV not regressed

## Anti-patterns
Content hidden forever if JS fails · everything animating at once · transitions longer than ~1 s or blocking the click · a fake-progress preloader · parallax on text or janky on mobile · different easing/duration per component · animating width/height/top/left · `transition: all` · `will-change` everywhere · fading the LCP image from opacity 0 · two animation systems fighting · hover-only interactions · intercepting cart/checkout/auth links · claiming scores that were not measured.

## Reply format (to the user)
Write in the user's language and tone (e.g. Roman Urdu if they write in it). Keep it short:
1. **What I changed** — 4–6 bullets (intro, transitions style chosen and why, coverage, performance fixes).
2. **Coverage line** — `38/41 blocks animated · all interactive elements have 6 states · static on purpose: …`.
3. **Measured** — CLS / LCP / Lighthouse if measured, or exactly what could not be measured and how to run it.
4. **How to tweak** — "change personality in `data-motion`, durations in `motion-tokens.css`, transition style in `data-vt`".
5. One suggested next step.
