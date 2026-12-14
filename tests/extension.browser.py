"""Run with Python + Playwright and an installed Edge. Uses a temporary profile."""
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from tempfile import TemporaryDirectory
from urllib.parse import urlsplit, parse_qs

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
EXT = ROOT / "extension"
KEY = "youjing.newtab.shortcuts.v1"


class IconServer(BaseHTTPRequestHandler):
    def do_GET(self):
        self.server.seen.append((self.path, self.headers.get("Referer")))
        self.send_response(200 if self.path == "/favicon.ico" else 404)
        self.send_header("Content-Type", "image/png")
        self.end_headers()
        self.wfile.write((EXT / "icon.png").read_bytes())

    def log_message(self, *args):
        pass


def run(ctx, server):
    errors = []
    page = ctx.pages[0]
    page.set_default_timeout(8000)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto("edge://newtab/")
    page.locator(".quick-row a").first.wait_for()
    assert page.url.startswith("chrome-extension://")
    links = [{"id": f"old-{i}", "title": f"站点{i}", "url": f"https://empty.test/{i}"} for i in range(100)]
    links[0]["url"] = f"http://127.0.0.1:{server.server_port}/nested/path?test=1#section"
    for count in (12, 0, 4, 100):
        page.evaluate("([k,v]) => localStorage.setItem(k, JSON.stringify(v))", [KEY, links[:count]])
        page.reload()
        page.locator(".add-site").wait_for()
        assert page.locator(".quick-row a").count() == count
        if count == 12:
            page.locator(".quick-row li:first-child img:only-child").wait_for()
            page.locator(".quick-row li:nth-child(2) .mark span:only-child").wait_for()
            assert set(server.seen) == {("/favicon.ico", None)}
        for width in (320, 390, 600, 790, 890, 1280, 1440, 1920):
            page.set_viewport_size({"width": width, "height": 800})
            page.evaluate("""() => {
              const box = selector => document.querySelector(selector).getBoundingClientRect()
              const bar = box('.search'), nav = box('nav'), add = box('.add-site')
              if (nav.left < bar.left - .1 || nav.right > bar.right + .1 ||
                  add.right > nav.right + .1 || add.left < nav.left || add.width < 53)
                throw Error('Misaligned controls at ' + innerWidth)
              const row = document.querySelector('.quick-row')
              if (innerWidth >= 800 && row.children.length <= 12 && row.scrollWidth > row.clientWidth)
                throw Error('Unexpected clipping at ' + innerWidth)
            }""")
        assert page.evaluate("k => JSON.parse(localStorage.getItem(k))", KEY) == links[:count]

    page.set_viewport_size({"width": 390, "height": 680})
    page.locator(".quick-row a").last.focus()
    assert page.locator(".quick-row").evaluate("el => el.scrollLeft > 0")
    page.locator("iframe").evaluate("el => el.remove()")
    # Enable interception only after the real local icon request. Playwright
    # ignores /favicon.ico when routing is active in this Edge build.
    ctx.route("https://**/*", lambda r: r.fulfill(content_type="text/html", body="<body>"))
    query = page.locator("[name=q]")
    query.fill("default engine")
    query.press("Enter")
    page.wait_for_url("https://**/*")
    assert "default engine" in [s for group in parse_qs(urlsplit(page.url).query).values() for s in group]
    assert not errors, errors
    print("OK: saved links, favicon + fallback, 32 layouts, scrolling and independent search")


if __name__ == "__main__":
    with sync_playwright() as p, TemporaryDirectory(ignore_cleanup_errors=True) as profile, \
            ThreadingHTTPServer(("127.0.0.1", 0), IconServer) as server:
        server.seen = []
        Thread(target=server.serve_forever, daemon=True).start()
        browser = p.chromium.launch_persistent_context(
            profile, channel="msedge", headless=True,
            args=[f"--disable-extensions-except={EXT}", f"--load-extension={EXT}",
                  "--no-proxy-server", "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"],
            ignore_default_args=["--disable-extensions"],
        )
        try:
            run(browser, server)
        finally:
            browser.close()
            server.shutdown()
