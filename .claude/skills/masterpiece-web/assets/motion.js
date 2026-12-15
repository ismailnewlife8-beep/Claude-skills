/* masterpiece-web · motion.js  — load with <script defer>. No dependencies, ~6 KB.
   Public API: MW.init(scope) · MW.ready() · MW.reveal(el) · MW.toast(text) · MW.auto(map) */
(function () {
  'use strict';
  var d = document, root = d.documentElement;
  var MW = window.MW = window.MW || {};
  var reduce = matchMedia('(prefers-reduced-motion: reduce)');
  var fine = matchMedia('(hover: hover) and (pointer: fine)');
  var io = null;

  /* ---------- readiness: fonts + LCP image decoded + (native) transition ready ---------- */
  function within(p, ms) { return Promise.race([p, new Promise(function (r) { setTimeout(r, ms); })]); }
  function lcp() {
    var el = d.querySelector('img[fetchpriority="high"],[data-lcp]');
    return el && el.tagName === 'IMG' && el.decode ? el.decode().catch(function () {}) : Promise.resolve();
  }
  function vt() {
    return new Promise(function (res) {
      var waited = 0, iv = setInterval(function () {
        if (window.__mwVT) { clearInterval(iv); window.__mwVT.ready.then(res, res); }
        else if ((waited += 16) > 160) { clearInterval(iv); res(); }
      }, 16);
    });
  }
  MW.ready = function () {
    if (root.classList.contains('mw-ready')) return Promise.resolve();
    var fonts = d.fonts && d.fonts.ready ? d.fonts.ready : Promise.resolve();
    return within(Promise.all([fonts, lcp()]), 1000).then(vt).then(function () {
      clearTimeout(window.__mwFailsafe);
      root.classList.add('mw-ready');
      d.dispatchEvent(new CustomEvent('mw:ready'));
    });
  };

  /* ---------- retrofit: auto-tag an existing site (<html data-mw-auto>) ---------- */
  var AUTO = {
    'main h1': { 'data-split': 'words' },
    'main h2, main h3, main p, main li, main blockquote, main figure, main form': { 'data-reveal': '' },
    'main img:not([fetchpriority="high"]):not([data-lcp])': { 'data-reveal': 'scale' },
    'main [class*="card"], main [class*="product"], main [class*="grid"] > *': { 'data-reveal': '' }
  };
  MW.auto = function (map, scope) {
    scope = scope || d;
    var vh = innerHeight;
    Object.keys(map || AUTO).forEach(function (sel) {
      scope.querySelectorAll(sel).forEach(function (el) {
        if (el.closest('[data-header],nav,header,[data-mw-skip]')) return;
        if (el.hasAttribute('data-reveal') || el.hasAttribute('data-split') || el.hasAttribute('data-intro')) return;
        if (el.closest('[data-reveal],[data-split]')) return;           // never nest reveals
        if (el.hasAttribute('data-revealed')) return;
        var attrs = (map || AUTO)[sel];
        Object.keys(attrs).forEach(function (a) { el.setAttribute(a, attrs[a]); });
      });
    });
  };

  /* ---------- prepare: split text, groups, counters, parallax, images ---------- */
  function split(el) {
    if (el.classList.contains('mw-split-done') || el.children.length) { el.classList.add('mw-split-done'); return; }
    var text = el.textContent.replace(/\s+/g, ' ').trim(), mode = el.getAttribute('data-split') || 'words', n = 0;
    var sr = d.createElement('span'); sr.className = 'mw-sr'; sr.textContent = text;
    var vis = d.createElement('span'); vis.setAttribute('aria-hidden', 'true');
    text.split(' ').forEach(function (word, wi, all) {
      var holder = d.createElement('span'); holder.className = 'mw-word';
      (mode === 'chars' ? Array.from(word) : [word]).forEach(function (piece) {
        var w = d.createElement('span'); w.className = 'mw-w';
        var s = d.createElement('span'); s.textContent = piece; s.style.setProperty('--mw-i', Math.min(n++, 28));
        w.appendChild(s); holder.appendChild(w);
      });
      vis.appendChild(holder);
      if (wi < all.length - 1) vis.appendChild(d.createTextNode(' '));
    });
    el.textContent = ''; el.appendChild(sr); el.appendChild(vis); el.classList.add('mw-split-done');
  }
  function prepare(scope) {
    try {
      scope.querySelectorAll('[data-reveal-group]').forEach(function (g) {
        var v = g.getAttribute('data-reveal-group');
        [].forEach.call(g.children, function (c) { if (!c.hasAttribute('data-reveal')) c.setAttribute('data-reveal', v); });
      });
      scope.querySelectorAll('[data-split]').forEach(split);
      scope.querySelectorAll('[data-intro]').forEach(function (el, i) {
        el.style.setProperty('--mw-i', el.getAttribute('data-intro-i') || Math.min(i, 10));
      });
      scope.querySelectorAll('[data-parallax]').forEach(function (el) {
        var v = parseFloat(el.getAttribute('data-parallax')); if (v) el.style.setProperty('--mw-par', v + 'px');
      });
      scope.querySelectorAll('img.mw-img').forEach(function (img) {
        var done = function () { img.classList.add('is-loaded'); };
        if (img.complete && img.naturalWidth) done();
        else { img.addEventListener('load', done, { once: true }); img.addEventListener('error', done, { once: true }); }
      });
    } catch (err) { root.classList.add('mw-failsafe'); if (window.console) console.warn('[masterpiece-web]', err); }
  }

  /* ---------- reveal on scroll ---------- */
  function release(el) {      // drop the gate once visible so hover/press transitions work again
    if (!el.hasAttribute('data-reveal')) return;
    var cs = getComputedStyle(el);
    var ms = (parseFloat(cs.transitionDuration) + parseFloat(cs.transitionDelay)) * 1000 || 800;
    setTimeout(function () { el.removeAttribute('data-reveal'); el.classList.remove('is-in'); el.setAttribute('data-revealed', ''); }, ms + 200);
  }
  function count(el) {
    var raw = el.getAttribute('data-count'), to = parseFloat(raw); if (isNaN(to)) return;
    var dec = (raw.split('.')[1] || '').length;
    var fmt = new Intl.NumberFormat(root.lang || undefined, { minimumFractionDigits: dec, maximumFractionDigits: dec });
    var pre = el.getAttribute('data-count-prefix') || '', suf = el.getAttribute('data-count-suffix') || '';
    if (reduce.matches) { el.textContent = pre + fmt.format(to) + suf; return; }
    var t0 = performance.now(), dur = 1400;
    (function tick(t) {
      var p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 4);
      el.textContent = pre + fmt.format(to * e) + suf;
      if (p < 1) requestAnimationFrame(tick);
    })(t0);
  }
  function show(el) { el.classList.add('is-in'); if (el.hasAttribute('data-count')) count(el); release(el); }
  MW.reveal = show;
  var pending = new Set();
  function onHit(entries) {
    var i = 0;
    entries.forEach(function (en) {
      if (!en.isIntersecting) return;
      io.unobserve(en.target); pending.delete(en.target);
      en.target.style.setProperty('--mw-i', Math.min(i++, 8));   // stagger within the batch that enters together
      show(en.target);
    });
  }
  function flushAtBottom() {   // elements in the last few % of the page can never cross the observer margin
    if (!pending.size || innerHeight + scrollY < root.scrollHeight - 4) return;
    var i = 0;
    pending.forEach(function (el) { io && io.unobserve(el); el.style.setProperty('--mw-i', Math.min(i++, 8)); show(el); });
    pending.clear();
  }
  function observe(scope) {
    var els = [].slice.call(scope.querySelectorAll('[data-reveal],[data-split],[data-count],.mw-check'));
    if (!('IntersectionObserver' in window)) { els.forEach(show); return; }
    if (!io) {
      io = new IntersectionObserver(onHit, { rootMargin: '0px 0px -8% 0px', threshold: 0 });
      addEventListener('scroll', flushAtBottom, { passive: true });
      addEventListener('resize', flushAtBottom, { passive: true });
    }
    els.forEach(function (el) { if (!el.__mw) { el.__mw = 1; pending.add(el); io.observe(el); } });
    flushAtBottom();
  }

  /* ---------- micro-interactions ---------- */
  function magnetic(scope) {
    if (!fine.matches || reduce.matches) return;
    scope.querySelectorAll('[data-magnetic]').forEach(function (el) {
      if (el.__mwMag) return; el.__mwMag = 1;
      var s = parseFloat(el.getAttribute('data-magnetic')) || 0.3, raf = 0;
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        var x = (e.clientX - r.left - r.width / 2) * s, y = (e.clientY - r.top - r.height / 2) * s;
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(function () { el.style.transition = 'translate var(--mw-dur-instant) linear'; el.style.translate = x + 'px ' + y + 'px'; });
      });
      el.addEventListener('pointerleave', function () {
        cancelAnimationFrame(raf);
        el.style.transition = 'translate var(--mw-dur-slow) var(--mw-ease-spring)'; el.style.translate = '0 0';
        setTimeout(function () { el.style.transition = ''; }, 650);
      });
    });
  }
  function once() {
    if (MW.__once) return; MW.__once = 1;
    d.addEventListener('pointerdown', function (e) {                 // ripple
      var b = e.target.closest && e.target.closest('.mw-btn,[data-ripple]');
      if (!b || b.disabled || reduce.matches) return;
      var r = b.getBoundingClientRect(), size = Math.max(r.width, r.height) * 2, s = d.createElement('span');
      s.className = 'mw-ripple';
      s.style.cssText = 'width:' + size + 'px;height:' + size + 'px;left:' + (e.clientX - r.left - size / 2) + 'px;top:' + (e.clientY - r.top - size / 2) + 'px';
      b.appendChild(s); s.addEventListener('animationend', function () { s.remove(); });
    }, { passive: true });
    d.addEventListener('click', function (e) {                       // accordion
      var t = e.target.closest && e.target.closest('[data-collapse]'); if (!t) return;
      var panel = d.getElementById(t.getAttribute('aria-controls')); if (!panel) return;
      var open = panel.getAttribute('data-open') !== 'true';
      panel.setAttribute('data-open', open); t.setAttribute('aria-expanded', open);
    });
    var h = d.querySelector('[data-header]');                        // header: shrink / hide on scroll down
    if (h) {
      var last = scrollY, tick = false;
      var upd = function () {
        var y = scrollY; h.classList.toggle('is-scrolled', y > 8);
        if (h.hasAttribute('data-header-hide') && !h.contains(d.activeElement)) {
          if (y > last + 4 && y > 120) h.classList.add('is-hidden');
          else if (y < last - 4 || y < 120) h.classList.remove('is-hidden');
        }
        if (Math.abs(y - last) > 4) last = y; tick = false;
      };
      addEventListener('scroll', function () { if (!tick) { tick = true; requestAnimationFrame(upd); } }, { passive: true }); upd();
      root.style.setProperty('--mw-header-h', h.offsetHeight + 'px');
    }
    var p = d.querySelector('.mw-progress');                         // progress bar fallback
    if (p && !(window.CSS && CSS.supports && CSS.supports('animation-timeline', 'scroll()'))) {
      var up = function () { var hh = root.scrollHeight - innerHeight; p.style.transform = 'scaleX(' + (hh > 0 ? scrollY / hh : 0) + ')'; };
      addEventListener('scroll', up, { passive: true }); up();
    }
  }
  MW.toast = function (text) {
    var box = d.getElementById('mw-toasts') || d.body.appendChild(Object.assign(d.createElement('div'), { id: 'mw-toasts' }));
    var t = d.createElement('div'); t.className = 'mw-toast'; t.setAttribute('role', 'status'); t.textContent = text; box.appendChild(t);
    setTimeout(function () { t.classList.add('is-leaving'); t.addEventListener('animationend', function () { t.remove(); }, { once: true }); }, 3200);
  };

  /* ---------- boot ---------- */
  MW.init = function (scope) {
    scope = scope || d;
    if (root.hasAttribute('data-mw-auto')) MW.auto(null, scope);
    prepare(scope); once(); magnetic(scope);
    MW.ready().then(function () { observe(scope); });
  };
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', function () { MW.init(d); });
  else MW.init(d);
})();
