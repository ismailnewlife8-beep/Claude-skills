/* masterpiece-web · native-hooks.js
   Inline this (or load it synchronously) in <head>. It must run before first render.
   1) adds html.js and the failsafe timer (content can never stay hidden)
   2) direction-aware + shared-element hooks for native cross-document View Transitions */
(function () {
  var d = document, root = d.documentElement;
  root.classList.add('js');
  window.__mwFailsafe = setTimeout(function () { root.classList.add('mw-ready', 'mw-failsafe'); }, 2500);

  var lastShared = null;
  addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    lastShared = a ? (a.querySelector('[data-mw-shared]') || a.closest('[data-mw-shared]')) : null;
  }, true);

  function dir(act) {
    if (!act) return 'forwards';
    if (act.navigationType === 'traverse' && act.from && act.entry) return act.entry.index < act.from.index ? 'backwards' : 'forwards';
    if (act.navigationType === 'reload') return 'none';
    return 'forwards';
  }
  function inView(el) {
    var r = el.getBoundingClientRect();
    return r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth;
  }
  function store(k) { try { k ? sessionStorage.setItem('mw-shared', k) : sessionStorage.removeItem('mw-shared'); } catch (_) {} }

  // OLD page, just before it is swapped out
  addEventListener('pageswap', function (e) {
    var t = e.viewTransition; if (!t) return;
    try { t.types && t.types.add(dir(e.activation)); } catch (_) {}
    var el = lastShared && lastShared.isConnected ? lastShared : null;
    if (!el && e.activation && e.activation.navigationType === 'traverse') el = d.querySelector('[data-mw-shared-hero]');
    if (el && inView(el)) {
      el.style.viewTransitionName = 'mw-shared';
      store(el.getAttribute('data-mw-shared'));
      t.finished.finally(function () { el.style.viewTransitionName = ''; });
    } else { store(null); }
    lastShared = null;
  });

  // NEW page, before its first frame is shown
  addEventListener('pagereveal', function (e) {
    var t = e.viewTransition; if (!t) return;
    window.__mwVT = t;
    try { t.types && t.types.add(dir(window.navigation && navigation.activation)); } catch (_) {}
    var k = null; try { k = sessionStorage.getItem('mw-shared'); } catch (_) {}
    if (k) {
      var sel = '[data-mw-shared="' + (window.CSS && CSS.escape ? CSS.escape(k) : k) + '"]';
      var el = d.querySelector(sel);
      if (el && inView(el)) {
        el.style.viewTransitionName = 'mw-shared';
        t.finished.finally(function () { el.style.viewTransitionName = ''; });
      }
    }
    store(null);
  });
})();
