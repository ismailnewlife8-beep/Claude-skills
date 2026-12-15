# Animation coverage map — no corner left behind

Rule: **if an element appears, moves, changes state or disappears, it has a deliberate animation.** Static is allowed only when written down as intentional. Consistency matters as much as presence: every animation uses motion tokens, so the whole site shares one rhythm.

## Contents
1. The four states and the enter/exit rule
2. Coverage checklist with recipes
3. Audit procedure
4. Coverage report template
5. Priorities by site type
6. What may stay static

## 1. States
- Every **interactive** element has six states: idle · hover · focus-visible · pressed · disabled · loading. Hover must have a touch equivalent (pressed feedback, ripple) — touch has no hover.
- Every **container that appears** has an enter *and* an exit (overlays, menus, toasts, tabs, accordions). Exits are shorter than enters (≈ 60 %).
- Every **async region** has a loading state (skeleton), a success state, and an empty/error state.

## 2. Checklist with recipes
Mark each: Done / N/A (no such element) / Static (with reason).

### Navigation
| Item | Recipe |
|---|---|
| Header entrance | `data-intro="fade"` on header content (not on the sticky wrapper) |
| Sticky header shrink / blur | `[data-header]` → `.is-scrolled` (motion.js) |
| Hide on scroll down, show on up | add `data-header-hide` |
| Link hover underline | `.mw-link` |
| Active page indicator | `aria-current="page"` + `.mw-link` (soft nav keeps it updated) |
| Mobile menu / drawer | `dialog.mw-drawer` + `showModal()`; hamburger icon morph with two CSS transforms on `aria-expanded` |
| Dropdown / mega menu | `[popover].mw-pop` or `.mw-collapse`; stagger its items with `data-reveal-group` |
| Breadcrumbs / pagination | `.mw-link`; active page slides underline |

### Hero and text
| Item | Recipe |
|---|---|
| Headline | `data-split="words"` (or `chars` for short display text) |
| Sub-text, CTA | `data-intro` in order |
| Background drift / media | `data-parallax` (small amplitude), or scale 1.04→1 on load (transform only) |
| Scroll hint | looping `translate` bounce, paused under reduced motion |
| Paragraphs, lists, quotes | `data-reveal` / `data-reveal-group` on the container |

### Content blocks
| Item | Recipe |
|---|---|
| Section entrance | children of a section get `data-reveal-group` |
| Cards | `.mw-card` (hover lift, image zoom, press) + group reveal |
| Images | `data-reveal="clip"` or `"scale"`; lazy images `.mw-img` |
| Stats / counters | `data-count` (final number stays in the HTML) |
| Timelines / steps | `data-reveal-group` with `"left"` / `"right"` alternating |
| Marquee / logo strip | `.mw-marquee` (+ pause control if > 5 s, see accessibility) |
| Accordion / FAQ | `.mw-collapse` + `[data-collapse]` button |
| Tabs | sliding indicator: one absolutely positioned bar animated with `translate` + `width` via `transform:scaleX`; panel content fades with `data-reveal="fade"` |
| Carousel / slider | native scroll-snap (`scroll-snap-type`) with drag; fade/scale the active slide with CSS |
| Lightbox | `dialog.mw-modal`, image morph via view-transition-name if opening from a thumbnail |
| Before/after, maps, charts | animate on first view (draw line, grow bars with `scaleY`) |

### Buttons and links
| Item | Recipe |
|---|---|
| Primary / secondary buttons | `.mw-btn` (+ `data-magnetic` on one hero CTA only) |
| Icon buttons | `.mw-btn` with fixed size; scale/rotate the icon, not the box |
| Async action | set `aria-busy="true"` → spinner; on success add `.is-success` + `.mw-check` |
| Text links in prose | `.mw-link` |

### Forms
| Item | Recipe |
|---|---|
| Fields | `.mw-field` (floating label, focus glow) |
| Validation error | `.mw-shake` on the field + error text `data-reveal="fade"` |
| Success | `.mw-check` + `MW.toast()` |
| Submit | `.mw-btn` loading state |
| Selects, checkboxes, toggles | animate the thumb/check with `transform` (`--mw-ease-spring`) |

### Overlays and feedback
| Item | Recipe |
|---|---|
| Modal / dialog | `dialog.mw-modal` (enter + exit + backdrop) |
| Drawer / cart | `dialog.mw-drawer` |
| Tooltip / popover | `[popover].mw-pop` |
| Toast / banner / cookie notice | `MW.toast()` / `.mw-toast` (slide in with transform, never push layout) |
| Skeletons | `.mw-skeleton` |

### Commerce (if any)
Add-to-cart: button `aria-busy` → success check + cart icon bounce (`--mw-ease-spring`) + `MW.toast`; cart drawer; quantity stepper (digit slides); price change (fade/slide the number); wishlist heart (scale + fill); gallery thumbnails swap with crossfade; sticky buy bar enters on scroll.

### Whole-page and system
Page-load intro · page transition · scroll progress bar (`.mw-progress`) · back-to-top (fade in after 600 px) · theme switch (View Transition or 250 ms colour crossfade) · footer reveal · 404 page (playful entrance + animated illustration) · offline/error pages · empty states · focus-ring animation.

## 3. Audit procedure
1. **Inventory** — list every page template and, per page, every component and state. Use `scripts/audit.py <dir>`; it prints un-animated content elements. Add interactive states by reading the CSS.
2. **Classify** each item Done / Missing / N/A / Static.
3. **Fill the gaps** using the recipes (reuse existing patterns before inventing).
4. **Check consistency** — grep the CSS for hard-coded `ms`/`cubic-bezier` outside tokens; replace with tokens.
5. **Re-audit** until the coverage line is ≥ 90 % and every interactive element has its six states.

## 4. Coverage report template (give the user a short version)
```
Coverage: 38/41 content blocks animated (93%) · 24/24 interactive elements with full states
Added:   intro sequence · page transitions (rise) · scroll reveals · 6 button states · modal/drawer enter+exit · skeletons
Static on purpose: legal footer text (long-form legal copy), cookie preferences table
Scores:  CLS 0 · LCP 1.6 s · Lighthouse mobile 97/100/100/100
```

## 5. Priorities by site type
- **Portfolio / agency:** page transitions (curtain/zoom + shared element), split-text hero, cursor-free polish; richer motion welcome.
- **E-commerce:** product-card hover, add-to-cart feedback, cart drawer, gallery transitions, sticky buy bar, skeletons for listings — keep motion fast (`techy`/`minimal`).
- **Corporate / services / blog:** `rise` transitions, calm reveals, strong readability; avoid parallax on text.
- **SaaS / dashboard:** `slide` transitions, skeletons, number counters, toast feedback, tab indicators.
- **Landing page:** scroll-story reveals, counters, marquee of logos, CTA magnetic effect, progress bar.

## 6. What may stay static
Long legal/body copy beyond the first paragraphs (reveal the section, not every line), text inside dense tables, content the user is actively reading or editing, anything where motion would hide information or hurt performance. Always write it down as "Static on purpose".
