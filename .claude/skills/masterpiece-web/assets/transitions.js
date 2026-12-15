/* masterpiece-web · transitions.js — page-transition engine, Tier 1 helper + Tier 2 soft navigation.
   Load with <script defer>. No dependencies.
   - Browsers with native cross-document View Transitions: does nothing except add prefetch hints.
   - Everything else (Firefox until it ships it, older browsers, forced via data-mw-nav="soft"):
     intercepts same-origin links, fetches the next page, swaps <main> inside a view transition
     (or a curtain wipe where even that is missing), keeps URL, title, meta, scroll and focus correct.
   Config (set window.MW.config BEFORE this script loads, or use html attributes):
     main      selector of the swapped container      default [data-mw-main] → main → #main
     mode      auto | soft | native | off              default auto   (html[data-mw-nav] also works)
     skip      RegExp of paths never intercepted       default cart / checkout / account / admin / login
     prefetch  boolean · prerender  boolean (native mode)   timeout  ms before falling back to a normal load */
(function () {
  'use strict';
  var d = document, root = d.documentElement, W = window;
  var MW = W.MW = W.MW || {};
  var cfg = MW.config = Object.assign({
    mode: root.getAttribute('data-mw-nav') || 'auto',
    skip: /^\/(wp-admin|wp-login\.php|cart|checkout|account|login|logout|admin)(\/|$)/i,
    prefetch: true, prerender: false, timeout: 8000, curtain: true, syncBodyClass: true
  }, MW.config || {});

  var native = 'CSSViewTransitionRule' in W;
  var mode = cfg.mode === 'auto' ? (native ? 'native' : 'soft') : cfg.mode;
  MW.navMode = mode;
  if (mode === 'off') return;

  /* ---------- Tier 1 helper: speculation rules so the next page is already there ---------- */
  if (mode === 'native') {
    if (cfg.prefetch && W.HTMLScriptElement && HTMLScriptElement.supports && HTMLScriptElement.supports('speculationrules')) {
      var rule = { where: { and: [
        { href_matches: '/*' },
        { not: { href_matches: ['/cart*', '/checkout*', '/account*', '/wp-admin*', '/wp-login*', '/login*', '/logout*'] } },
        { not: { selector_matches: '[data-mw-skip],[rel~="nofollow"]' } }
      ] }, eagerness: 'moderate' };
      var rules = {}; rules[cfg.prerender ? 'prerender' : 'prefetch'] = [rule];
      var s = d.createElement('script'); s.type = 'speculationrules'; s.textContent = JSON.stringify(rules); d.head.appendChild(s);
    }
    return;
  }
  if (!history.pushState || !W.fetch || !W.DOMParser) return;

  /* ---------- helpers ---------- */
  function getMain(doc) { return doc.querySelector(cfg.main || '[data-mw-main]') || doc.querySelector('[data-mw-main]') || doc.querySelector('main') || doc.querySelector('#main'); }
  function eligible(a, e) {
    if (!a || !a.href) return false;
    if (e && (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) return false;
    if (a.target && a.target !== '_self') return false;
    if (a.hasAttribute('download') || a.hasAttribute('data-mw-skip') || a.closest('[data-mw-skip]')) return false;
    if (/\bexternal\b/.test(a.getAttribute('rel') || '')) return false;
    var u; try { u = new URL(a.href, location.href); } catch (_) { return false; }
    if (u.origin !== location.origin || !/^https?:$/.test(u.protocol)) return false;
    if (u.pathname === location.pathname && u.search === location.search) return false;   // same page / in-page anchor: browser handles it
    if (cfg.skip && cfg.skip.test(u.pathname)) return false;
    if (/\.(pdf|zip|rar|png|jpe?g|gif|webp|avif|svg|mp4|mp3|xml|json|txt|docx?|xlsx?)$/i.test(u.pathname)) return false;
    return true;
  }
  function absolutize(scope, base) {
    var skip = /^(#|mailto:|tel:|javascript:|data:|blob:)/i;
    scope.querySelectorAll('[src],[href],[poster],[srcset]').forEach(function (el) {
      ['src', 'href', 'poster'].forEach(function (attr) {
        var v = el.getAttribute(attr); if (v && !skip.test(v)) { try { el.setAttribute(attr, new URL(v, base).href); } catch (_) {} }
      });
      var ss = el.getAttribute('srcset');
      if (ss) el.setAttribute('srcset', ss.split(',').map(function (p) { p = p.trim().split(/\s+/); try { p[0] = new URL(p[0], base).href; } catch (_) {} return p.join(' '); }).join(', '));
    });
  }

  /* ---------- fetching + prefetch cache ---------- */
  var cache = new Map();
  function load(url) {
    if (cache.has(url)) return cache.get(url);
    var ctrl = 'AbortController' in W ? new AbortController() : null;
    var timer = setTimeout(function () { ctrl && ctrl.abort(); }, cfg.timeout);
    var p = fetch(url, { credentials: 'same-origin', signal: ctrl && ctrl.signal, headers: { 'X-Requested-With': 'mw-soft' } }).then(function (r) {
      clearTimeout(timer);
      if (!r.ok || (r.headers.get('content-type') || '').indexOf('text/html') < 0) throw new Error('not-html');
      if (new URL(r.url).origin !== location.origin) throw new Error('cross-origin');
      return r.text().then(function (t) { return { url: r.url, doc: new DOMParser().parseFromString(t, 'text/html') }; });
    });
    cache.set(url, p);
    p.catch(function () { cache.delete(url); });
    setTimeout(function () { cache.delete(url); }, 30000);
    return p;
  }

  /* ---------- head sync (title, meta, canonical, JSON-LD, new stylesheets) ---------- */
  function syncHead(nd, base) {
    d.title = nd.title;
    d.documentElement.lang = nd.documentElement.lang || d.documentElement.lang;
    ['meta[name="description"]', 'link[rel="canonical"]', 'meta[property^="og:"]', 'meta[name^="twitter:"]', 'meta[name="robots"]', 'script[type="application/ld+json"]'].forEach(function (sel) {
      d.head.querySelectorAll(sel).forEach(function (n) { n.remove(); });
      nd.head.querySelectorAll(sel).forEach(function (n) { d.head.appendChild(d.importNode(n, true)); });
    });
    d.head.querySelectorAll('style[data-mw-added]').forEach(function (n) { n.remove(); });
    var inlineNow = [].map.call(d.head.querySelectorAll('style'), function (s) { return s.textContent; });
    nd.head.querySelectorAll('style').forEach(function (s) {
      if (inlineNow.indexOf(s.textContent) < 0) { var n = d.createElement('style'); n.setAttribute('data-mw-added', ''); n.textContent = s.textContent; d.head.appendChild(n); }
    });
    var have = {}; d.querySelectorAll('link[rel~="stylesheet"]').forEach(function (l) { have[l.href] = 1; });
    var waits = [];
    nd.head.querySelectorAll('link[rel~="stylesheet"]').forEach(function (l) {
      var href; try { href = new URL(l.getAttribute('href'), base).href; } catch (_) { return; }
      if (have[href]) return;
      var n = d.createElement('link'); n.rel = 'stylesheet'; n.href = href; if (l.media) n.media = l.media;
      waits.push(new Promise(function (res) { n.onload = n.onerror = res; setTimeout(res, 3000); }));
      d.head.appendChild(n);
    });
    nd.head.querySelectorAll('script[src]').forEach(function (sc) {
      var src; try { src = new URL(sc.getAttribute('src'), base).href; } catch (_) { return; }
      if ([].some.call(d.scripts, function (x) { return x.src === src; })) return;
      var n = d.createElement('script'); n.src = src; n.async = false; if (sc.type) n.type = sc.type; d.head.appendChild(n);
    });
    return Promise.all(waits);
  }

  /* ---------- the swap ---------- */
  function swap(res) {
    var nd = res.doc, cur = getMain(d), nxt = getMain(nd);
    if (!cur || !nxt) throw new Error('no-main');
    absolutize(nxt, res.url);
    var imp = d.importNode(nxt, true);
    imp.querySelectorAll('script').forEach(function (s) {            // scripts inside <main> run again
      var n = d.createElement('script');
      [].forEach.call(s.attributes, function (a) { n.setAttribute(a.name, a.value); });
      n.text = s.textContent; s.replaceWith(n);
    });
    if (cfg.syncBodyClass) d.body.className = nd.body.className;
    cur.replaceWith(imp);
    d.querySelectorAll('[data-header] a[href], nav a[href]').forEach(function (a) {   // current-page state
      var same = false; try { same = new URL(a.href, location.href).pathname === location.pathname; } catch (_) {}
      same ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
    });
    return imp;
  }
  function a11y(main) {
    var live = d.getElementById('mw-announcer');
    if (!live) { live = d.createElement('div'); live.id = 'mw-announcer'; live.className = 'mw-sr'; live.setAttribute('aria-live', 'polite'); d.body.appendChild(live); }
    live.textContent = d.title;
    main.setAttribute('tabindex', '-1'); main.focus({ preventScroll: true });
  }

  /* ---------- slow-navigation bar & fallback curtain ---------- */
  function bar() {
    var el = d.querySelector('.mw-topbar') || d.body.appendChild(Object.assign(d.createElement('div'), { className: 'mw-topbar' }));
    var on = false;
    return {
      start: function () { on = true; el.style.opacity = 1; el.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(.85)' }], { duration: 3000, easing: 'cubic-bezier(.1,.6,.2,1)', fill: 'forwards' }); },
      done: function () { if (!on) return; el.animate([{ transform: 'scaleX(1)', opacity: 1 }, { transform: 'scaleX(1)', opacity: 0 }], { duration: 300, fill: 'forwards' }); }
    };
  }
  function curtain(update) {
    var c = d.body.appendChild(Object.assign(d.createElement('div'), { className: 'mw-curtain' }));
    var ease = 'cubic-bezier(.65,0,.35,1)', two = function () { return new Promise(function (r) { requestAnimationFrame(function () { requestAnimationFrame(r); }); }); };
    return c.animate([{ clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 420, easing: ease, fill: 'forwards' }).finished
      .then(function () { update(); return two(); })
      .then(function () { return c.animate([{ clipPath: 'inset(0 0 0 0)' }, { clipPath: 'inset(0 0 100% 0)' }], { duration: 520, easing: ease, fill: 'forwards' }).finished; })
      .then(function () { c.remove(); });
  }
  function transition(update, dir, sharedEl) {
    if (sharedEl) sharedEl.style.viewTransitionName = 'mw-shared';
    if (d.startViewTransition) {
      var t = d.startViewTransition(update);
      try { t.types && t.types.add(dir); } catch (_) {}
      return t.finished.catch(function () {}).then(function () { if (sharedEl) sharedEl.style.viewTransitionName = ''; });
    }
    if (!cfg.curtain || matchMedia('(prefers-reduced-motion: reduce)').matches) { update(); return Promise.resolve(); }
    return curtain(update);
  }

  /* ---------- navigation ---------- */
  var idx = (history.state && history.state.mwIdx) || 0, navId = 0, loaded = location.pathname + location.search;
  history.scrollRestoration = 'manual';
  history.replaceState(Object.assign({}, history.state, { mwIdx: idx }), '');

  function go(url, o) {
    o = o || {};
    var id = ++navId, u = new URL(url, location.href), b = bar();
    var slow = setTimeout(b.start, 250);
    return load(u.href).then(function (res) {
      if (id !== navId) return null;
      return syncHead(res.doc, res.url).then(function () {
        if (id !== navId) return null;
        var key = o.shared && o.shared.getAttribute('data-mw-shared');
        return transition(function () {
          if (o.push) {
            history.replaceState(Object.assign({}, history.state, { mwIdx: idx, mwY: W.scrollY }), '');
            history.pushState({ mwIdx: ++idx }, '', res.url);
          }
          var main = swap(res);
          loaded = location.pathname + location.search;
          var y = o.pop ? o.y || 0 : 0;
          if (location.hash && d.getElementById(location.hash.slice(1))) d.getElementById(location.hash.slice(1)).scrollIntoView();
          else W.scrollTo({ top: y, behavior: 'instant' });
          if (key) {                                                 // shared-element target on the new page
            var t = d.querySelector('[data-mw-shared="' + (W.CSS && CSS.escape ? CSS.escape(key) : key) + '"]');
            if (t && t !== o.shared) { t.style.viewTransitionName = 'mw-shared'; setTimeout(function () { t.style.viewTransitionName = ''; }, cfg.timeout); }
          }
          MW.init && MW.init(main);
          a11y(main);
          d.dispatchEvent(new CustomEvent('mw:swap', { detail: { url: res.url } }));
        }, o.dir || 'forwards', o.shared);
      });
    }).catch(function () { if (id === navId) location.href = u.href; })     // any failure → normal navigation, never a dead end
      .then(function () { clearTimeout(slow); b.done(); });
  }
  MW.go = function (url) { return go(url, { push: true }); };

  d.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!eligible(a, e)) return;
    e.preventDefault();
    var shared = a.querySelector('[data-mw-shared]') || a.closest('[data-mw-shared]');
    go(a.href, { push: true, dir: 'forwards', shared: shared && shared.getBoundingClientRect().bottom > 0 ? shared : null });
  });
  addEventListener('popstate', function (e) {
    if (location.pathname + location.search === loaded) return;     // hash-only change
    var n = (e.state && e.state.mwIdx) || 0, back = n < idx, hero = d.querySelector('[data-mw-shared-hero]');
    idx = n;
    go(location.href, { pop: true, y: e.state && e.state.mwY, dir: back ? 'backwards' : 'forwards', shared: hero });
  });

  /* ---------- prefetch on intent ---------- */
  if (cfg.prefetch) {
    var timer = 0;
    var warm = function (e) { var a = e.target.closest && e.target.closest('a[href]'); if (!eligible(a)) return; load(a.href).catch(function () {}); };
    d.addEventListener('pointerover', function (e) { clearTimeout(timer); timer = setTimeout(function () { warm(e); }, 65); }, { passive: true });
    d.addEventListener('touchstart', warm, { passive: true });
    d.addEventListener('focusin', warm);
  }
})();
