"""Exercise the built Pages site with Chrome before publishing it."""
import functools
import os
import shutil
import struct
import sys
import threading
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote_plus, urljoin, urlsplit
from xml.etree import ElementTree

from playwright.sync_api import expect, sync_playwright


class StaticSite(SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass


def check_home_icons(page):
    manifest_url = page.locator('link[rel="manifest"]').evaluate("el => el.href")
    response = page.request.get(manifest_url)
    assert response.ok, manifest_url
    manifest = response.json()
    assert manifest["short_name"] and urljoin(manifest_url, manifest["start_url"]) == page.url
    assert any("maskable" in icon.get("purpose", "").split() for icon in manifest["icons"])
    apple = page.locator('link[rel="apple-touch-icon"]').evaluate("el => el.href")
    icons = [(apple, "180x180")]
    icons.extend((urljoin(manifest_url, icon["src"]), icon["sizes"]) for icon in manifest["icons"])
    config_url = urljoin(page.url, page.locator('meta[name="msapplication-config"]').get_attribute("content"))
    config = page.request.get(config_url)
    assert config.ok, config_url
    tile = ElementTree.fromstring(config.body()).find(".//square150x150logo")
    icons.append((urljoin(config_url, tile.attrib["src"]), "150x150"))
    for url, sizes in icons:
        response = page.request.get(url)
        assert response.ok, url
        png = response.body()
        assert png.startswith(b"\x89PNG\r\n\x1a\n"), url
        width, height = struct.unpack(">II", png[16:24])
        assert f"{width}x{height}" in sizes.split(), url


def check_home_intro(context, base):
    for width, height in [(1280, 840), (390, 844)]:
        page = context.new_page()
        page.emulate_media(reduced_motion="no-preference")
        page.set_viewport_size({"width": width, "height": height})
        page.goto(base + "/", wait_until="domcontentloaded")
        masthead = page.locator(".home-masthead")
        series = page.locator("#series")
        expect(masthead).to_have_css("min-height", f"{height}px")
        expect(series).not_to_be_in_viewport()
        expect(series.get_by_role("heading")).to_be_in_viewport(ratio=1)
        expect(series).to_have_css("opacity", "1")
        expect(masthead).to_have_css("animation-name", "none")
        settled_height = masthead.bounding_box()["height"]
        assert settled_height < height
        page.reload(wait_until="domcontentloaded")
        assert masthead.bounding_box()["height"] == settled_height
        page.close()

    page = context.new_page()
    page.emulate_media(reduced_motion="no-preference")
    page.goto(base + "/#series")
    expect(page.locator("#series")).to_be_in_viewport()
    expect(page.locator(".home-masthead")).to_have_css("animation-name", "none")
    page.close()


def check_navigation(page, base):
    page.goto(base + "/")
    check_home_icons(page)
    expect(page.get_by_role("button", name="글 검색")).to_have_text("")
    expect(page.locator(".home-series + .home-reading a")).to_have_count(3)
    expect(page.locator(".home-reading + .home-feed .home-post__summary")).to_have_count(1)
    if page.locator(".ad-slot").count():
        loader = page.locator('script[src*="/adsbygoogle.js"]')
        expect(loader).to_have_count(1)
        assert loader.get_attribute("data-overlays") is None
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
    expect(page.locator(".post-index li").first).to_be_visible()
    page.go_back()
    expect(page.locator(".page-loader")).to_be_hidden()

    page.locator(".series-card.series-lob").click()
    rows = page.locator(".archive-series-list li:visible")
    expect(rows.first).to_contain_text("Readme")
    expect(rows.nth(1)).to_contain_text("Level01")
    expect(rows.first.locator(".series-entry__cover")).to_be_visible()
    expect(rows.first.locator(".series-entry__body strong")).to_contain_text("BOF")
    expect(rows.first.locator(".series-entry__excerpt")).to_be_visible()
    total = rows.count()
    page.locator(".archive-reset").click()
    expect(page.locator(".archive-series-list")).to_be_hidden()
    expect(page.locator(".js-result .series-entry__body:visible")).to_have_count(0)
    page.go_back()
    expect(rows).to_have_count(total)
    rows.first.get_by_role("link").click()
    expect(page.locator(".series-progress")).to_contain_text(f"1/{total}")
    page.locator(".article__section-navigator .next a").click()
    expect(page.locator(".series-progress")).to_contain_text(f"2/{total}")
    series_link = page.locator(".post-cover__series")
    expect(series_link).to_have_text(f"LOB · 2/{total}")
    expect(series_link).to_have_attribute("href", page.get_by_role("link", name="시리즈 목록").get_attribute("href"))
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
    expect(dialog.locator(".search-series a")).to_have_count(5)
    for query, title in [("스택프레임", "스택 프레임"), ("PLT GOT", "PLT와 GOT")]:
        dialog.get_by_role("searchbox").fill(query)
        expect(dialog.locator(".post-search__results a").first).to_contain_text(title)
    series_count = dialog.locator('[data-series-title="webhacking.kr"]').get_attribute("data-count")
    dialog.get_by_role("searchbox").fill("webhacking.kr")
    expect(dialog.locator(".post-search__results a").first).to_have_text(f"webhacking.kr 시리즈 {series_count}편 보기")
    dialog.get_by_role("searchbox").press("ArrowDown")
    expect(dialog.locator('a[aria-current="true"]')).to_contain_text("Level 01")
    dialog.get_by_role("searchbox").fill("pwntools")
    expect(dialog.locator(".post-search__results a").first).to_contain_text("pwntools 정리")
    expect(dialog.locator(".post-search__results small").first).to_have_text("태그 · pwntools")
    dialog.get_by_role("searchbox").fill("no-such-blog-topic-000")
    expect(dialog.locator(".search-browse")).to_be_visible()
    expect(dialog.get_by_role("searchbox")).to_have_value("no-such-blog-topic-000")
    dialog.get_by_role("searchbox").fill("Pipeline")
    expect(dialog.get_by_role("link").first).to_contain_text("Pipeline")
    page.keyboard.press("Escape")
    expect(dialog).to_be_hidden()


def check_filters(page, base):
    page.goto(base + "/archive.html?category=study")
    picker = page.locator("#archive-picker")
    opener = page.locator(".archive-picker-open")
    status = page.locator(".archive-selection [role=status]")
    raw = page.locator(".js-result li[data-tags]").evaluate_all("rows => rows.map(r => [r.dataset.categories, r.dataset.tags])")
    rows = [(categories.split(), {unquote_plus(t).lower() for t in tags.split(",")}) for categories, tags in raw]
    study = [tags for categories, tags in rows if "study" in categories]
    study_label = f"Study · {len(study)}편"
    filtered_label = f"Study / pwntools · {sum('pwntools' in tags for tags in study)}편"
    expect(status).to_have_text(study_label)
    expect(page.locator('.site-nav [data-nav-category="study"]')).to_have_attribute("aria-current", "location")
    opener.click()
    expect(picker.get_by_role("searchbox")).to_be_focused()
    expect(picker.locator('[data-tag="LOB"]')).to_have_count(0)
    assert 0 < picker.locator('[data-options="recommended"] button').count() <= 6
    page.keyboard.press("Escape")
    expect(opener).to_be_focused()
    page.keyboard.press("Tab")
    assert not picker.evaluate("el => el.contains(document.activeElement)")
    opener.click()
    picker.get_by_role("searchbox").fill("pwntools")
    picker.locator('[data-tag="pwntools"]').click()
    expect(status).to_have_text(filtered_label)
    expect(opener).to_be_focused()
    shared = page.url
    assert parse_qs(urlsplit(shared).query) == {"category": ["study"], "tag": ["pwntools"]}
    other = page.context.new_page()
    other.goto(shared)
    expect(other.locator(".archive-selection [role=status]")).to_have_text(filtered_label)
    other.close()

    row = page.locator(".js-result li:visible a").filter(has_text="pwntools 정리").first
    post_url = row.get_attribute("href")
    top = row.bounding_box()["y"]
    row.click()
    back = page.get_by_role("link", name="Study 목록으로")
    expect(back).to_have_attribute("href", shared)
    back.click()
    expect(page).to_have_url(shared)
    expect(row).to_be_focused()
    assert abs(row.bounding_box()["y"] - top) < 5
    page.locator(".archive-chip").click()
    expect(status).to_have_text(study_label)
    page.go_back()
    expect(status).to_have_text(filtered_label)
    page.go_forward()
    expect(status).to_have_text(study_label)

    for alias in ("plt", "PLT"):
        page.goto(base + "/archive.html?tag=" + alias)
        expect(status).to_have_text(f"PLT · {sum('plt' in tags for _, tags in rows)}편")
        page.locator('[data-category="study"]').click()
        expect(status).to_have_text(f"Study / PLT · {sum('plt' in tags for tags in study)}편")
    page.goto(base + "/archive.html?tag=LOB")
    page.locator('.site-nav [data-nav-category="study"]').click()
    expect(status).to_have_text(study_label)
    assert parse_qs(urlsplit(page.url).query) == {"category": ["study"]}
    page.go_back()
    page.locator('[data-category="study"]').click()
    expect(status).to_have_text("Study / LOB · 0편")
    page.get_by_role("button", name="전체 분류에서 보기").click()
    expect(status).to_have_text(f"LOB · {sum('lob' in tags for _, tags in rows)}편")
    page.goto(base + post_url)
    expect(page.locator(".article-return")).to_have_attribute("href", "/archive.html?category=study")


def check_code_blocks(page, base):
    page.set_viewport_size({"width": 390, "height": 844})
    page.goto(base + "/archive.html")
    page.locator(".js-result a").filter(has_text="cURL").first.click()
    blocks = page.locator("[itemprop=articleBody] .article-code")
    expect(blocks.locator(".article-code__language").filter(has_text="Shell").first).to_be_visible()
    index = blocks.evaluate_all("""blocks => blocks.findIndex(block => {
      const pre = block.querySelector('pre');
      return pre.scrollWidth > pre.clientWidth + 1;
    })""")
    assert index >= 0, "Expected a wide code example on mobile"
    block = blocks.nth(index)
    source = block.locator("pre code").text_content()
    wrap = block.get_by_role("button", name="줄바꿈")
    wrap.click()
    expect(wrap).to_have_attribute("aria-pressed", "true")
    assert block.locator("pre").evaluate("pre => pre.scrollWidth <= pre.clientWidth + 1")
    expect(page.locator('[data-code-wrap][aria-pressed="true"]')).to_have_count(1)

    # Capture the exact clipboard payload without writing to the host clipboard.
    page.evaluate("""() => Object.defineProperty(navigator, 'clipboard', {
      configurable: true, value: {writeText: async text => { window.copiedCode = text; }}
    })""")
    block.get_by_role("button", name="코드 복사").click()
    expect(block.get_by_role("status")).to_have_text("복사됨")
    assert page.evaluate("window.copiedCode") == source
    page.evaluate("() => { navigator.clipboard.writeText = () => Promise.reject(new Error('denied')); }")
    block.get_by_role("button", name="코드 복사").click()
    field = block.get_by_role("textbox", name="직접 복사할 코드 원문")
    expect(field).to_be_focused()
    assert field.input_value() == source
    assert field.evaluate("el => el.selectionStart === 0 && el.selectionEnd === el.value.length")
    wrap.click()
    expect(field).to_have_count(0)
    expect(wrap).to_have_attribute("aria-pressed", "false")


def check_mobile_layout(page, base):
    page.set_viewport_size({"width": 390, "height": 844})
    page.goto(base + "/")
    expect(page.locator(".home-title-letter").last).to_have_css("animation-name", "none")
    if page.locator(".ad-slot").count():
        expect(page.locator('script[src*="/adsbygoogle.js"]')).to_have_attribute("data-overlays", "collapsed-bottom")
    expect(page.locator(".home-post h3").first).to_be_in_viewport(ratio=1)
    expect(page.locator(".home-post time").first).to_be_in_viewport(ratio=1)
    page.locator(".home-reading a").filter(has_text="ARM").click()
    cover = page.locator(".post-cover__art img")
    expect(cover).to_be_visible()
    cover.evaluate("img => img.decode()")
    expect(page.locator(".post-cover__summary")).to_be_in_viewport(ratio=1)
    text = page.locator(".post-cover__text").bounding_box()
    image = cover.bounding_box()
    assert image["y"] >= text["y"] + text["height"] and image["height"] <= 100
    page.set_viewport_size({"width": 320, "height": 560})
    page.goto(base + "/archive.html")
    page.locator(".archive-picker-open").click()
    picker = page.locator("#archive-picker")
    box = picker.bounding_box()
    assert abs(box["y"] + box["height"] - 560) < 2
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    picker.get_by_role("searchbox").fill("webhacking")
    expect(picker.locator('[data-tag="webhacking.kr(old)"]')).to_be_visible()
    picker.get_by_role("searchbox").press("Tab")
    page.keyboard.press("Tab")
    expect(picker.locator(".picker-close")).to_be_focused()
    page.keyboard.press("Escape")
    expect(page.locator(".archive-picker-open")).to_be_focused()

def check_reading_design(page, base):
    page.goto(base + "/")
    expect(page.locator(".series-card")).to_have_count(4)
    page.goto(base + "/archive.html?tag=Fedora+Catle+3")
    rows = page.locator(".archive-series-list li:visible")
    expect(rows).to_have_count(6)
    expect(rows.first).to_contain_text("Readme")
    expect(rows.last).to_contain_text("Level5")
    rows.first.get_by_role("link").click()
    expect(page.locator(".post-cover__series")).to_have_text("FC3 · 1/6")
    page.locator(".article__section-navigator .next a").click()
    expect(page.locator(".post-cover__series")).to_have_text("FC3 · 2/6")

    page.goto(base + "/about.html")
    assert 1 <= page.locator("#project + ul li").count() <= 5
    page.locator(".project-history summary").click()
    expect(page.locator(".project-history li").first).to_be_visible()

    page.set_viewport_size({"width": 390, "height": 844})
    page.goto(base + "/")
    # Exercise the viewer even when the external article image host is offline.
    sample = page.request.get(base + "/assets/img/home/workbench.webp").body()
    page.route("**/arm/pipeline/1.png", lambda route: route.fulfill(content_type="image/webp", body=sample))
    page.locator(".home-reading a").filter(has_text="ARM").click()
    zoom = page.locator(".post-figure .post-image-zoom")
    picture = page.locator(".post-figure img")
    picture.scroll_into_view_if_needed()
    expect(zoom).to_be_visible()
    page.mouse.move(0, 0)
    expect(zoom).to_have_css("opacity", "0")
    picture.hover()
    expect(zoom).to_have_css("opacity", "1")
    image_box = picture.bounding_box()
    assert zoom.bounding_box()["y"] >= image_box["y"] + image_box["height"] - 1
    page.mouse.move(0, 0)
    zoom.focus()
    expect(zoom).to_have_css("opacity", "1")
    position = page.evaluate("scrollY")
    zoom.press("Enter")
    viewer = page.get_by_role("dialog", name="이미지 확대")
    expect(viewer).to_be_visible()
    stage = viewer.locator(".post-image-stage")
    assert stage.evaluate("el => el.scrollWidth > el.clientWidth")
    viewer.get_by_role("button", name="화면에 맞추기").click()
    assert stage.evaluate("el => el.scrollWidth === el.clientWidth")
    page.keyboard.press("Escape")
    expect(viewer).to_be_hidden()
    expect(zoom).to_be_focused()
    assert abs(page.evaluate("scrollY") - position) < 2
    page.unroute("**/arm/pipeline/1.png")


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
            check_home_intro(context, base)
            page = context.new_page()
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            check_navigation(page, base)
            check_filters(page, base)
            check_article(page, base)
            check_mobile_layout(page, base)
            check_code_blocks(page, base)
            check_reading_design(page, base)
            assert not errors, errors
        server.shutdown()
    print("Navigation, series, search, article code and images, and project history passed.")


if __name__ == "__main__":
    run(Path(sys.argv[1] if len(sys.argv) > 1 else "_site").resolve())
