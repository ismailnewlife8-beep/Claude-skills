# Accessibility and resilience

A masterpiece works for everyone: people who get motion sick, people without JavaScript, keyboard and screen-reader users, slow phones, touch-only devices.

## Contents
1. Reduced motion
2. No-JS and failure modes
3. Focus and announcements on navigation
4. Keyboard, screen reader, touch
5. Auto-moving content
6. Low-power and data-saving
7. Scroll behaviour
8. Checklist

## 1. Reduced motion (`prefers-reduced-motion: reduce`)
Already built into the assets; keep it when adding custom motion.
- Tokens collapse: travel distances and blur become 0, stagger 0, durations ≈ 200–300 ms → reveals become short fades.
- Page transitions become a 200 ms crossfade; shared-element morph effectively disabled.
- Parallax, marquee, shimmer, magnetic, ripple, smooth scroll are off; counters jump to the final value.
- Do not remove *feedback* (focus rings, pressed states, state changes); change how it looks, not whether it exists.
- Test: DevTools → Rendering → "Emulate CSS media feature prefers-reduced-motion".

## 2. No-JS and failure modes
- All gating is under `html.js`; no JS = fully visible, fully usable page.
- `html.mw-failsafe` (2.5 s) force-reveals everything if scripts are slow or crash. Keep the timer.
- Content is real HTML: counters keep the final number, split text keeps a screen-reader copy, collapsed panels are still in the DOM.
- Soft navigation falls back to a normal page load on any error or timeout. Links are real `<a href>` always.
- Test: disable JavaScript; throttle to Slow 3G; block `motion.js` and reload.

## 3. Focus and announcements on navigation
Soft navigation moves focus to `<main>` (`tabindex="-1"`, `preventScroll`) and writes the new title into an `aria-live="polite"` region. Native navigations get a real page load (the browser handles focus). Don't trap focus in transitions; the skip link must still work (`.mw-skip`).

## 4. Keyboard, screen reader, touch
- Every hover effect has a `:focus-visible` equivalent (the CSS includes it); never `outline:none` without a replacement.
- Dialogs use `<dialog>` + `showModal()` (focus trap, Esc, inert background for free); popovers use the Popover API.
- Animated decorative elements: `aria-hidden="true"`; informative ones keep text alternatives.
- Touch: nothing depends on hover; provide pressed feedback (`:active`, ripple); targets ≥ 44×44 px.
- Hover-only effects are wrapped in `@media (hover:hover)` so they don't stick on touch.

## 5. Auto-moving content (WCAG 2.2.2)
Anything that moves automatically for more than 5 s alongside other content (marquee, carousel autoplay, looping background video) needs a visible pause control, or must pause on hover/focus. `.mw-marquee[data-paused]` pauses it; add a button toggling that attribute. Never autoplay with sound. Flashing > 3 times/second is forbidden.

## 6. Low-power and data-saving
Respect `navigator.connection.saveData` and `(prefers-reduced-data: reduce)` where available: drop blur transitions, parallax and heavy images; keep fades. Pause animations in hidden tabs and when off-screen.

## 7. Scroll behaviour
Never replace native scroll with a hijacked one that breaks the back button, find-in-page, anchor links, keyboard scrolling or text selection. If smooth-scroll libraries (Lenis) are used: enable only on `(pointer:fine)`, keep anchors working, disable under reduced motion, and never apply to nested scrollers. Use `scroll-padding-top` for sticky headers (set by motion.js).

## 8. Checklist
- [ ] Reduced motion tested; no vestibular triggers (large parallax, spinning, full-screen zoom) when reduced
- [ ] No-JS render complete; failsafe works
- [ ] Focus visible everywhere; keyboard path through nav, forms, dialogs, transitions
- [ ] Soft navigation announces and focuses correctly
- [ ] Auto-moving content pausable; no flashing
- [ ] Contrast unchanged during animation end states (final state meets 4.5:1)
- [ ] Touch devices: no hover-only features; pressed feedback present
