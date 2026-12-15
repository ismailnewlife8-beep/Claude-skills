# Motion tokens and personalities

`assets/motion-tokens.css` is the single source of truth. No animation anywhere may hard-code a duration, easing, distance or stagger; consistency across hundreds of small animations is what makes a site feel designed instead of decorated.

## Tokens
| Token | Default | Use |
|---|---|---|
| `--mw-dur-instant` | 100 ms | pressed feedback |
| `--mw-dur-fast` | 200 ms | hover, focus, small toggles |
| `--mw-dur-base` | 350 ms | menus, cards, overlays |
| `--mw-dur-slow` | 600 ms | reveals, intro pieces |
| `--mw-dur-hero` | 900 ms | hero moments, split text, clip reveals |
| `--mw-ease-out` | cubic-bezier(.16,1,.3,1) | things **arriving** (default) |
| `--mw-ease-in` | cubic-bezier(.7,0,.84,0) | things **leaving** |
| `--mw-ease-in-out` | cubic-bezier(.65,0,.35,1) | things **travelling** (page wipes, shared elements) |
| `--mw-ease-spring` | `linear()` spring (cubic fallback) | playful feedback: toasts, cart bounce, magnetic return |
| `--mw-dist-sm/md/lg` | 12 / 24 / 48 px | travel distance |
| `--mw-stagger` | 70 ms | gap between siblings (cap the index at 8) |
| `--mw-vt-out` / `--mw-vt-in` | 300 / 600 ms | page transition |
| `--mw-bg` | #fff | real page background (painted behind transitions) |

## Personalities (`<html data-motion="…">`)
| Personality | Feel | Durations | Distance | Easing | Typical sites |
|---|---|---|---|---|---|
| `elegant` | calm, confident | slow-ish, stagger 80 ms | 20 px | out-expo | services, studios, restaurants, blogs |
| `playful` | bouncy, friendly | medium, stagger 55 ms | 32 px | spring | kids, food, consumer apps, games |
| `techy` | crisp, instant | short, stagger 40 ms | 16 px | sharp out | SaaS, tools, dashboards, dev products |
| `luxury` | slow, weighty, blur | long, stagger 110 ms | 28 px | out-expo | fashion, jewellery, cosmetics, hospitality |
| `minimal` | almost invisible | short, stagger 50 ms | 12 px | out-expo | docs, news, portfolios of text |
Pick **one** per site (ask the user if the brand is unclear; otherwise infer from the content and say what you chose). Override tokens in `:root` only for brand-specific tweaks, never per component.

## Timing rules of thumb
- Hover/focus 150–250 ms; pressed 80–120 ms; overlays 250–400 ms; reveals 500–700 ms; hero 800–1100 ms; page transition 300 out + 600 in.
- Exits ≈ 60 % of the enter duration.
- Larger or farther things move longer. Never exceed 1.2 s for anything the user waits on.
- Stagger: 40–110 ms between siblings; total sequence ≤ 600 ms regardless of item count (cap the index).
- Distance: 12–32 px is enough; large travel looks cheap and costs more.

## Easing rules
Arrive = ease-out. Leave = ease-in. Travel = ease-in-out. Bounce = spring, only for small elements and only on playful/luxury-light surfaces. Linear is for continuous loops (marquee, spinner, shimmer, progress) and colour fades.

## Don'ts
- Don't animate size/position properties; use transform and opacity (clip-path and filter sparingly).
- Don't mix easings arbitrarily on one component.
- Don't stack different animations on the same property of one element (the later transition wins and the earlier is lost; use `translate`/`scale` individual properties or release the gate — motion.js already releases `data-reveal` after it finishes).
- Don't run decorative motion in the first 100 ms of load.
