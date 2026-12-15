#!/usr/bin/env python3
"""masterpiece-web audit.

Static checks (stdlib only, always available):
    python scripts/audit.py path/to/index.html            # one file
    python scripts/audit.py path/to/site_dir              # every .html under a folder
Live checks (needs: pip install playwright && playwright install chromium):
    python scripts/audit.py index.html --live http://localhost:8000/index.html
    python scripts/audit.py index.html --live file:///abs/path/index.html --out ./mw-audit
Options: --json  machine-readable output.   Exit code 1 when any FAIL is found.

What it answers: is there pop-in / layout shift, is any element left un-animated,
are fonts / images / scripts set up to avoid reflow, is reduced-motion handled,
does the page-transition setup exist, are the SEO basics present, and (live) what
are CLS / LCP and are any reveal elements stuck hidden.
"""
import argparse, json, os, re, sys
from html.parser import HTMLParser
from pathlib import Path

VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr", "param"}
ANIM_ATTRS = ("data-reveal", "data-intro", "data-split", "data-count", "data-parallax", "data-reveal-group", "data-revealed")
# containers (section/article) are judged through their children; only leaf content counts
CANDIDATES = {"figure", "h1", "h2", "h3", "img", "blockquote", "form", "details", "p", "li"}
LAYOUT_PROPS = re.compile(r"\b(width|height|top|left|right|bottom|margin(?:-\w+)?|padding(?:-\w+)?)\s*:")


class Page(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack, self.in_head, self.in_style, self.in_title = [], False, False, False
        self.title = ""
        self.lang = None
        self.meta, self.links, self.imgs, self.head_scripts = {}, [], [], []
        self.inline_css, self.h1 = [], 0
        self.unanimated, self.candidates, self.animated = [], 0, 0
        self.has = {"viewport": False, "expect": False, "font_preload": False, "jsonld": False, "noscript": False,
                    "html_js_gate": False, "data_motion": False, "data_vt": False, "skip_link": False, "main_id": False}
        self.interactive, self.interactive_styled = 0, 0

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        cls = a.get("class", "") or ""
        if tag == "html":
            self.lang = a.get("lang")
            self.has["data_motion"] = "data-motion" in a
            self.has["data_vt"] = "data-vt" in a
        if tag == "head": self.in_head = True
        if tag == "title": self.in_title = True
        if tag == "style": self.in_style = True
        if tag == "noscript": self.has["noscript"] = True
        if tag == "main" and a.get("id") == "main": self.has["main_id"] = True
        if tag == "meta":
            n = (a.get("name") or a.get("property") or "").lower()
            if n: self.meta[n] = a.get("content", "")
            if n == "viewport": self.has["viewport"] = True
        if tag == "link":
            rel = (a.get("rel") or "").lower()
            self.links.append(a)
            if "expect" in rel and a.get("blocking") == "render": self.has["expect"] = True
            if "preload" in rel and a.get("as") == "font": self.has["font_preload"] = True
        if tag == "script":
            if a.get("type") == "application/ld+json": self.has["jsonld"] = True
            if self.in_head and a.get("src") and "native-hooks" not in a["src"] and not any(k in a for k in ("defer", "async")) and a.get("type") != "module":
                self.head_scripts.append(a.get("src"))
        if tag == "a" and "skip" in cls: self.has["skip_link"] = True
        if tag == "h1": self.h1 += 1
        # animation coverage
        self_anim = any(k in a for k in ANIM_ATTRS) or "mw-" in cls or "data-parallax" in a
        inherited = any(self.stack)
        if tag in CANDIDATES and self.in_body():
            self.candidates += 1
            if self_anim or inherited: self.animated += 1
            else: self.unanimated.append(f"<{tag}{' class=' + repr(cls) if cls else ''}{' id=' + repr(a['id']) if 'id' in a else ''}>")
        if tag in ("a", "button", "summary") and self.in_body():
            self.interactive += 1
            if "mw-" in cls or tag == "summary" or inherited: self.interactive_styled += 1
        if tag == "img": self.imgs.append(a)
        if tag not in VOID:
            self.stack.append(self_anim)

    def in_body(self): return not self.in_head

    def handle_endtag(self, tag):
        if tag == "head": self.in_head = False
        if tag == "title": self.in_title = False
        if tag == "style": self.in_style = False
        if tag not in VOID and self.stack: self.stack.pop()

    def handle_data(self, data):
        if self.in_title: self.title += data
        if self.in_style: self.inline_css.append(data)


def gather_css(page, html_path):
    css = "\n".join(page.inline_css)
    for l in page.links:
        if "stylesheet" in (l.get("rel") or "") and l.get("href") and not re.match(r"https?:|//", l["href"]):
            p = (html_path.parent / l["href"].split("?")[0].split("#")[0]).resolve()
            if p.exists(): css += "\n" + p.read_text(errors="ignore")
    return css


def audit_file(path):
    f = []  # findings: (level, area, message)
    add = lambda lvl, area, msg: f.append({"level": lvl, "area": area, "message": msg})
    page = Page(); page.feed(path.read_text(errors="ignore"))
    css = gather_css(page, path)

    # ---- pop-in / layout stability
    if not page.has["viewport"]: add("FAIL", "load", "missing <meta name=viewport>")
    if not page.has["expect"]: add("WARN", "load", 'no <link rel="expect" href="#main" blocking="render"> — first paint may show a half-built page')
    if not page.has["main_id"]: add("INFO", "load", 'no <main id="main"> (needed by rel=expect and the skip link)')
    for src in page.head_scripts: add("FAIL", "load", f"render-blocking script in <head>: {src} (add defer, or inline it if it is the tiny native-hooks)")
    no_dim = [i.get("src", "?") for i in page.imgs if not (i.get("width") and i.get("height")) and not re.search(r"aspect-ratio", i.get("style", ""))]
    if no_dim: add("FAIL", "layout-shift", f"{len(no_dim)} <img> without width+height (causes layout shift): {', '.join(no_dim[:4])}")
    if page.imgs and page.imgs[0].get("loading") == "lazy": add("WARN", "perf", "first image is loading=lazy — if it is the hero/LCP image remove it and add fetchpriority=high")
    if page.imgs and not any(i.get("fetchpriority") == "high" for i in page.imgs): add("INFO", "perf", "no image has fetchpriority=high (set it on the LCP image)")
    if "@font-face" in css:
        if not page.has["font_preload"]: add("WARN", "fonts", "@font-face used but no <link rel=preload as=font> for the main font")
        if "font-display" not in css: add("FAIL", "fonts", "@font-face without font-display")
        if "size-adjust" not in css: add("WARN", "fonts", "no size-adjust fallback font — text may reflow when the web font arrives")
    raw = path.read_text(errors="ignore")
    if "native-hooks" not in raw and "classList.add('js')" not in raw and 'classList.add("js")' not in raw:
        add("WARN", "load", "html.js gate script not found (native-hooks.js) — reveal gating and failsafe are not wired")

    # ---- animation coverage
    if page.candidates:
        pct = round(100 * page.animated / page.candidates)
        lvl = "PASS" if pct >= 90 else ("WARN" if pct >= 60 else "FAIL")
        add(lvl, "coverage", f"{page.animated}/{page.candidates} content elements animated ({pct}%)")
        for u in page.unanimated[:12]: add("INFO", "coverage", f"un-animated: {u}")
        if len(page.unanimated) > 12: add("INFO", "coverage", f"…and {len(page.unanimated) - 12} more")
    if page.interactive:
        add("INFO", "coverage", f"{page.interactive_styled}/{page.interactive} interactive elements carry a masterpiece class or an animated parent; verify the rest have hover/focus/active states in CSS")
    if not page.has["data_motion"]: add("INFO", "tokens", "no data-motion personality on <html>")
    if "--mw-dur" not in css: add("WARN", "tokens", "motion tokens not found — animations may hard-code durations/easings")

    # ---- page transitions
    if "@view-transition" not in css: add("WARN", "transitions", "no @view-transition rule — multi-page navigations will hard-cut")
    if "transitions.js" not in raw: add("INFO", "transitions", "transitions.js not referenced (needed for the fallback in browsers without native cross-document transitions)")
    if not page.has["data_vt"]: add("INFO", "transitions", "no data-vt style chosen (defaults to rise)")

    # ---- CSS hygiene
    if "prefers-reduced-motion" not in css: add("FAIL", "a11y", "no prefers-reduced-motion handling in CSS")
    n_all = len(re.findall(r"transition\s*:\s*all\b", css))
    if n_all: add("WARN", "perf", f"{n_all}× 'transition: all' — list the exact properties")
    for m in re.finditer(r"@keyframes\s+([\w-]+)\s*\{((?:[^{}]|\{[^{}]*\})*)\}", css):
        if LAYOUT_PROPS.search(m.group(2)): add("WARN", "perf", f"@keyframes {m.group(1)} animates a layout property (use transform/opacity)")
    if len(re.findall(r"will-change\s*:", css)) > 10: add("WARN", "perf", "more than 10 will-change declarations (each is a GPU layer)")

    # ---- SEO basics
    if not page.title.strip(): add("FAIL", "seo", "missing <title>")
    elif not 15 <= len(page.title.strip()) <= 65: add("WARN", "seo", f"title length {len(page.title.strip())} (aim 15–65)")
    if not page.meta.get("description"): add("FAIL", "seo", "missing meta description")
    if page.h1 != 1: add("WARN", "seo", f"{page.h1} <h1> elements (want exactly 1)")
    if not page.lang: add("FAIL", "seo", "missing lang on <html>")
    if not any("canonical" in (l.get("rel") or "") for l in page.links): add("WARN", "seo", "no canonical link")
    if not any(k.startswith("og:") for k in page.meta): add("INFO", "seo", "no Open Graph tags")
    no_alt = [i.get("src", "?") for i in page.imgs if "alt" not in i]
    if no_alt: add("FAIL", "seo", f"{len(no_alt)} <img> without alt")
    if not page.has["jsonld"]: add("INFO", "seo", "no JSON-LD structured data")
    if not page.has["skip_link"]: add("INFO", "a11y", "no skip link")
    return f


INIT_JS = """
window.__mw={cls:0,shifts:[],lcp:0,lcpEl:null,long:0};
try{new PerformanceObserver(l=>{for(const e of l.getEntries()){if(!e.hadRecentInput){__mw.cls+=e.value;
 __mw.shifts.push({v:+e.value.toFixed(4),t:Math.round(e.startTime),n:(e.sources||[]).map(s=>s.node?(s.node.nodeName+(s.node.id?'#'+s.node.id:'')):'?').slice(0,2)})}}}).observe({type:'layout-shift',buffered:true})}catch(e){}
try{new PerformanceObserver(l=>{const e=l.getEntries().pop();__mw.lcp=Math.round(e.startTime);__mw.lcpEl=e.element?e.element.nodeName+(e.element.id?'#'+e.element.id:''):null}).observe({type:'largest-contentful-paint',buffered:true})}catch(e){}
try{new PerformanceObserver(l=>{__mw.long+=l.getEntries().length}).observe({type:'longtask',buffered:true})}catch(e){}
"""
STUCK_JS = """() => [...document.querySelectorAll('[data-reveal],[data-intro],[data-split]')].filter(el => {
  const cs = getComputedStyle(el); const r = el.getBoundingClientRect();
  return r.height > 0 && r.top < innerHeight * 0.9 && r.bottom > 0 && (parseFloat(cs.opacity) < 0.95 || cs.visibility === 'hidden');
}).map(el => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (typeof el.className === 'string' && el.className ? '.' + el.className.split(' ')[0] : ''))"""


def audit_live(url, out):
    f = []
    add = lambda lvl, area, msg: f.append({"level": lvl, "area": area, "message": msg})
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        add("INFO", "live", "Playwright not installed — live checks skipped (pip install playwright && playwright install chromium)")
        return f
    out = Path(out); out.mkdir(parents=True, exist_ok=True)
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()
            ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
            page = ctx.new_page()
            errors = []
            page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
            page.on("pageerror", lambda e: errors.append(str(e)))
            try:
                cdp = ctx.new_cdp_session(page)
                cdp.send("Emulation.setCPUThrottlingRate", {"rate": 4})
                cdp.send("Network.enable")
                cdp.send("Network.emulateNetworkConditions", {"offline": False, "latency": 150, "downloadThroughput": 204800, "uploadThroughput": 96000})
                add("INFO", "live", "throttled: mobile 390px, 4× CPU slowdown, ~1.6 Mbps / 150 ms (Slow-4G-like)")
            except Exception:
                add("INFO", "live", "could not apply throttling; numbers are optimistic")
            page.add_init_script(INIT_JS)
            page.goto(url, wait_until="load")
            page.wait_for_timeout(3500)
            page.screenshot(path=str(out / "load-final.png"))
            m = page.evaluate("window.__mw")
            above = page.evaluate(STUCK_JS)
            if above: add("FAIL", "live", f"{len(above)} element(s) still hidden in the first screen 3.5 s after load: {', '.join(above[:6])}")
            # scroll through so every reveal fires, then look for leftovers
            h = page.evaluate("document.documentElement.scrollHeight")
            for y in range(0, h, 380):
                page.evaluate(f"window.scrollTo(0,{y})"); page.wait_for_timeout(140)
            page.wait_for_timeout(1500)
            left = page.evaluate("[...document.querySelectorAll('[data-reveal]:not(.is-in)')].length")
            if left: add("FAIL", "live", f"{left} [data-reveal] element(s) never revealed after scrolling the whole page")
            m = page.evaluate("window.__mw")
            cls = round(m["cls"], 4)
            add("PASS" if cls <= 0.01 else ("WARN" if cls <= 0.1 else "FAIL"), "live", f"CLS {cls} (target 0)")
            for s in m["shifts"][:5]: add("INFO", "live", f"layout shift {s['v']} at {s['t']} ms on {', '.join(s['n'])}")
            if m["lcp"]:
                add("PASS" if m["lcp"] <= 2500 else ("WARN" if m["lcp"] <= 4000 else "FAIL"), "live", f"LCP {m['lcp']} ms ({m['lcpEl']}) under throttling")
            if m["long"] > 5: add("WARN", "live", f"{m['long']} long tasks (>50 ms) — check JS cost of animations")
            if errors: add("WARN", "live", f"{len(errors)} console error(s): {errors[0][:120]}")
            # page transition: click first internal nav link and capture frames
            page.evaluate("window.scrollTo(0,0)"); page.wait_for_timeout(300)
            link = page.evaluate("""() => { const a=[...document.querySelectorAll('a[href]')].find(a=>a.origin===location.origin && a.pathname!==location.pathname && !a.target && !a.hash); return a ? a.href : null }""")
            if link:
                page.click(f"a[href='{page.evaluate('(h)=>[...document.querySelectorAll(\"a[href]\")].find(a=>a.href===h).getAttribute(\"href\")', link)}']")
                for i, ms in enumerate((60, 160, 300, 500, 800)):
                    page.wait_for_timeout(ms if i == 0 else ms - (60, 160, 300, 500, 800)[i - 1])
                    page.screenshot(path=str(out / f"nav-{i}-{ms}ms.png"))
                page.wait_for_timeout(1200)
                m2 = page.evaluate("window.__mw || {cls:0}")
                add("INFO", "live", f"transition frames saved to {out}/nav-*.png — view them: no frame may be blank/white or half-built")
                add("PASS" if (m2.get('cls') or 0) <= 0.01 else "WARN", "live", f"CLS after navigating: {round(m2.get('cls') or 0, 4)}")
            else:
                add("INFO", "live", "no internal link found to test page transitions")
            browser.close()
    except Exception as e:  # browser missing, file blocked, etc.
        add("INFO", "live", f"live checks could not run: {str(e).splitlines()[0][:160]}")
    return f


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("target"); ap.add_argument("--live"); ap.add_argument("--out", default="mw-audit"); ap.add_argument("--json", action="store_true")
    a = ap.parse_args()
    t = Path(a.target)
    files = sorted(t.rglob("*.html")) if t.is_dir() else [t]
    files = [x for x in files if "node_modules" not in x.parts]
    if not files: sys.exit("no .html files found")
    report = {str(p): audit_file(p) for p in files}
    if a.live: report["LIVE " + a.live] = audit_live(a.live, a.out)
    fails = sum(1 for v in report.values() for x in v if x["level"] == "FAIL")
    if a.json: print(json.dumps(report, indent=2)); sys.exit(1 if fails else 0)
    icon = {"FAIL": "✗", "WARN": "!", "INFO": "·", "PASS": "✓"}
    for name, items in report.items():
        print(f"\n== {name}")
        for lvl in ("FAIL", "WARN", "PASS", "INFO"):
            for x in (i for i in items if i["level"] == lvl): print(f"  {icon[lvl]} [{lvl}] {x['area']}: {x['message']}")
    warns = sum(1 for v in report.values() for x in v if x["level"] == "WARN")
    print(f"\nSummary: {fails} FAIL · {warns} WARN across {len(report)} target(s)")
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
