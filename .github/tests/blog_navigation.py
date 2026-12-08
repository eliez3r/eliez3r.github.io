"""Exercise the built Pages site with Chrome before publishing it."""
import functools
import os
import shutil
import sys
import threading
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright


class StaticSite(SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass


def check_navigation(page, base):
    page.goto(base + "/")
    next_page = page.get_by_role("link", name="다음 페이지")
    expect(next_page).to_have_attribute("href", "/page2/")
    loading = []
    page.on("console", lambda msg: loading.append(msg.text) if msg.text == "page-loader-visible" else None)
    page.evaluate("""() => {
      const loader = document.querySelector('.page-loader');
      new MutationObserver(() => { if (!loader.hidden) console.info('page-loader-visible'); })
        .observe(loader, {attributes: true, attributeFilter: ['hidden']});
    }""")

    def delayed_response(route):
        time.sleep(0.65)
        route.continue_()

    page.route("**/page2/", delayed_response)
    next_page.click()
    expect(page).to_have_url(base + "/page2/")
    expect(page.locator(".page-loader")).to_be_hidden()
    assert loading, "The pagination link did not display its loading state"
    assert not page.locator(".home-masthead img").count()
    page.go_back()
    expect(page.locator(".page-loader")).to_be_hidden()

    page.locator(".series-card.series-lob").click()
    rows = page.locator(".archive-series-list li:visible")
    expect(rows.first).to_contain_text("Readme")
    expect(rows.nth(1)).to_contain_text("Level01")
    total = rows.count()
    page.locator(".archive-reset").click()
    expect(page.locator(".archive-series-list")).to_be_hidden()
    page.go_back()
    expect(rows).to_have_count(total)
    rows.first.get_by_role("link").click()
    expect(page.locator(".series-progress")).to_contain_text(f"1/{total}")
    page.locator(".article__section-navigator .next a").click()
    expect(page.locator(".series-progress")).to_contain_text(f"2/{total}")
    page.get_by_role("link", name="시리즈 목록").click()
    expect(rows).to_have_count(total)


def check_article(page, base):
    page.goto(base + "/")
    page.locator(".home-reading a").filter(has_text="PLT").click()
    desktop_toc = page.locator(".js-toc-root a")
    desktop_toc.nth(1).click()
    expect(desktop_toc.nth(1)).to_have_attribute("aria-current", "location")
    page.set_viewport_size({"width": 390, "height": 844})
    mobile = page.locator(".mobile-toc")
    mobile.locator("summary").click()
    target = mobile.locator("nav a").nth(1)
    anchor = target.get_attribute("href")
    target.click()
    assert urlsplit(page.url).fragment == anchor[1:]
    expect(mobile.locator("nav")).to_be_hidden()
    page.wait_for_function("""() => Math.abs(document.getElementById(
        decodeURIComponent(location.hash.slice(1))).getBoundingClientRect().top - 68) < 3""")

    page.keyboard.press("/")
    dialog = page.get_by_role("dialog")
    dialog.get_by_role("searchbox").fill("webhacking.kr")
    expect(dialog.get_by_role("link").first).to_contain_text("Web.kr")
    dialog.get_by_role("searchbox").fill("Pipeline")
    expect(dialog.get_by_role("link").first).to_contain_text("Pipeline")
    page.keyboard.press("Escape")
    expect(dialog).to_be_hidden()


def run(directory):
    handler = functools.partial(StaticSite, directory=str(directory))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as playwright:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        base = f"http://127.0.0.1:{server.server_port}"
        chrome = os.environ.get("CHROME_BIN") or shutil.which("google-chrome")
        with playwright.chromium.launch(executable_path=chrome) as browser:
            context = browser.new_context(viewport={"width": 1280, "height": 840}, reduced_motion="reduce")
            # Site navigation and search must work independently of external embeds and CDNs.
            context.route("**/*", lambda r: r.continue_() if r.request.url.startswith(base + "/") else r.abort())
            page = context.new_page()
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            check_navigation(page, base)
            check_article(page, base)
            assert not errors, errors
        server.shutdown()
    print("Pagination, loading state, archive history, series navigation, TOCs and search passed.")


if __name__ == "__main__":
    run(Path(sys.argv[1] if len(sys.argv) > 1 else "_site").resolve())
