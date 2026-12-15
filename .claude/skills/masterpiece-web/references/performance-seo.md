# Performance and SEO — fast by construction

Motion on a slow site feels worse than no motion. These budgets are part of the finish gate.

## Contents
1. Budgets
2. Animation performance rules
3. Loading performance
4. SEO and discoverability
5. Third parties
6. Measuring

## 1. Budgets (mobile, throttled: Slow 4G, 4× CPU)
| Metric | Target | Hard fail |
|---|---|---|
| CLS | 0 (≤ 0.01) | > 0.1 |
| LCP | ≤ 2.0 s (aim 1.5–1.8) | > 4 s |
| INP | < 200 ms | > 500 ms |
| Lighthouse mobile | ≥ 95 in all four categories | any < 90 |
| Animation JS | ≤ 30 KB gzipped total (motion.js + transitions.js ≈ 12 KB) | > 60 KB |
| Frame rate | 60 fps on a mid-range Android | visible jank |

## 2. Animation performance
- Animate **transform** and **opacity** (compositor-only). `clip-path` is fine; `filter`/`backdrop-filter` sparingly and never on huge areas.
- Never animate `width`, `height`, `top`, `left`, `margin`, `padding`, `font-size`. Use `scale`, `translate`, `grid-template-rows 0fr→1fr` (collapse) instead.
- `will-change` only on elements that animate *right now* and remove it; never in a global rule.
- Prefer CSS (transitions, keyframes, scroll-driven animations, View Transitions, `@starting-style`) over JS. When JS is needed: `requestAnimationFrame`, passive listeners, one IntersectionObserver for all reveals, no scroll-handler layout reads.
- Pause or skip what's off-screen or in a hidden tab (IntersectionObserver + `animation-play-state`).
- Parallax: small amplitude (≤ 40 px desktop, 16 px mobile), CSS scroll-driven only, never on text blocks.
- Large libraries (GSAP, three.js, Lottie) only when the effect is impossible in CSS; import the single module needed, defer it, and lazy-load below-the-fold usage.
- Heavy transitions (blur) get a lighter fallback on `(max-width: 768px)` or `prefers-reduced-data`.

## 3. Loading performance
- Critical CSS inline; the rest non-blocking; remove unused CSS; minify and compress (Brotli/gzip).
- JS: `defer`, split by route, no render-blocking scripts in head (the tiny native-hooks excepted).
- Images: AVIF/WebP, `srcset/sizes`, width/height, lazy below the fold, `fetchpriority=high` on the LCP image only.
- Fonts: WOFF2, preload 1–2, `font-display:swap`, metric-matched fallback; avoid more than 2 families / 4 weights.
- Server: HTTP/2 or 3, long-lived immutable caching for hashed assets, `Cache-Control` for HTML short, CDN.
- Preconnect only to origins used above the fold; `dns-prefetch` for the rest.
- Use the back/forward cache: avoid `unload` handlers and `Cache-Control: no-store` on normal pages.
- `content-visibility:auto` + `contain-intrinsic-size` for long, below-the-fold sections.

## 4. SEO and discoverability
- One `<h1>`; logical heading order; semantic landmarks (`header, nav, main, footer`).
- Unique `<title>` (≈ 15–60 chars) and meta description (≈ 70–160 chars) per page; canonical URL; `lang` on `<html>`.
- Open Graph and Twitter card tags; a real share image.
- JSON-LD: `Organization`/`WebSite` sitewide; `Product`, `Article`, `LocalBusiness`, `FAQPage`, `BreadcrumbList` where they apply — only describe content that is actually on the page.
- `sitemap.xml`, `robots.txt`, clean URLs, 301s for moves, a helpful 404.
- Alt text for meaningful images; descriptive link text.
- **Motion and SEO:** animated content must exist in the HTML (reveal hides visually only; split text keeps a `.mw-sr` copy; counters keep the final number as text). Never inject core content only after an animation. Soft navigation keeps real URLs and updates title/meta/canonical, and every link still works as a normal link.
- Core Web Vitals are a ranking signal; motion must never regress them.

## 5. Third parties
Tag managers, chat widgets, ad scripts, social embeds: load after interaction or after `load`, behind a facade, with reserved space. Audit with a throttled run before and after adding any.

## 6. Measuring
- `python scripts/audit.py <html|dir>` static checks (alt, width/height, blocking scripts, fonts, transitions, reduced-motion, SEO basics).
- `… --live <url>` throttled mobile run: CLS, LCP element, stuck-hidden elements, console errors, transition frames.
- Lighthouse (DevTools or CLI) and PageSpeed Insights for field data; compare before/after in the report.
