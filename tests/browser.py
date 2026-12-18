"""Optional browser smoke test. Run npm run build, then python tests/browser.py."""
import json
import os
import shutil
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = "https://lisankit.test/"
ASSETS = {"index.html", "web/style.css", "web/app.js", "lib/check.js",
          "web/sample.js", "dist/LisanKit.html"}


def exercise(browser, entry):
    context = browser.new_context(viewport={"width": 1280, "height": 900}, offline=True)
    page = context.new_page()
    page.set_default_timeout(5000)
    errors, requests = [], []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)

    def route(req):
        asset = req.request.url.removeprefix(ORIGIN)
        requests.append(asset)
        if asset in ASSETS:
            req.fulfill(path=ROOT / asset)
        else:
            req.abort()

    page.route("**/*", route)
    page.goto(ORIGIN + entry)
    rows = page.locator(".issue")
    assert rows.count() == 5, errors
    initial = list(requests)
    assert set(initial) == ({entry} if entry.startswith("dist/") else ASSETS - {"dist/LisanKit.html"})
    for width in [320, 375, 680, 720, 980, 1360]:
        page.set_viewport_size({"width": width, "height": 810})
        assert page.evaluate("document.documentElement.scrollWidth") <= width
    page.locator("#language").click()
    assert page.locator("html").get_attribute("dir") == "ltr"
    page.get_by_role("button", name="Missing key").click()
    assert rows.count() == 2
    page.fill("#query", "ITEM")
    assert rows.count() == 1
    rows.first.locator("button").click()
    assert "cart" in page.eval_on_selector("#target", "a=>a.value.slice(a.selectionStart,a.selectionEnd)")
    with page.expect_download() as download:
        page.click("#save")
    data = json.loads(download.value.path().read_text(encoding="utf8"))
    assert data["counts"]["missing"] == 2 and len(data["issues"]) == 5
    page.click("#fixed")
    assert page.is_visible("#notice.clean")
    with page.expect_download() as translation:
        page.click("#saveTarget")
    assert translation.value.path().read_text(encoding="utf8") == page.input_value("#target")
    page.click("#clearAll")
    assert page.input_value("#target") == ""
    page.set_input_files("#sourceFile", ROOT / "examples/en.json")
    page.set_input_files("#targetFile", ROOT / "examples/ar.fixed.json")
    page.click("#run")
    assert page.is_visible("#notice.clean")
    page.fill("#target", '{"bad":1,"bad":{}}')
    assert not page.is_visible("#save")
    page.keyboard.press("Control+Enter")
    assert "Duplicate" in page.inner_text("#alert")
    page.fill("#target", '{}')
    page.fill("#locale", "bad_code")
    page.click("#run")
    assert page.is_visible("#alert")
    page.click("#plural")
    assert page.is_disabled("#locale")
    page.fill("#source", json.dumps({"<b>tag</b>": "a", **{f"k{i}": i for i in range(100)}}))
    page.click("#run")
    assert rows.count() == 50 and page.locator(".issue b").count() == 0
    page.click("#more")
    assert rows.count() == 100
    page.click("#reverse")
    assert page.input_value("#source") == "{}"
    page.on("dialog", lambda dialog: dialog.accept())
    page.click("#sample")
    assert rows.count() == 5
    assert not errors, errors
    assert requests == initial, requests
    context.close()
    print(f"OK {entry} - offline, viewport sizes, local files, filters, navigation, export, errors")


if __name__ == "__main__":
    with sync_playwright() as pw:
        chromium = os.getenv("CHROMIUM") or shutil.which("chromium")
        session = pw.chromium.launch(executable_path=chromium)
        for document in ["index.html", "dist/LisanKit.html"]:
            exercise(session, document)
        session.close()
