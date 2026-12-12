"""Exercise the generated offline reader with temporary books in Chromium."""
import os
import tempfile
import zipfile
from pathlib import Path
from playwright.sync_api import sync_playwright
from reportlab.pdfgen.canvas import Canvas


def fixtures(folder):
    pdf = folder / "Atlas.pdf"
    doc = Canvas(str(pdf))
    for number in range(8):
        doc.drawString(60, 730, f"The star atlas {number + 1}")
        for i in range(16):
            doc.drawString(60, 680 - i * 24, "The sky was clear.")
        doc.showPage()
    doc.save()
    epub = folder / "Voyage.epub"
    with zipfile.ZipFile(epub, "w") as z:
        z.writestr("META-INF/container.xml",
                   '<container><rootfile full-path="book.opf"/></container>')
        z.writestr("book.opf", '<package><manifest><item href="intro.xhtml" id="a"/>'
                   '</manifest><spine><itemref idref="a"/></spine></package>')
        z.writestr("intro.xhtml", '<html xmlns="http://www.w3.org/1999/xhtml">'
                   '<body><h1>Nightfall</h1><p>Sunset</p></body></html>')
    return [pdf, epub]


def test_reader(page, folder):
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.on("dialog", lambda dialog: dialog.accept())
    page.set_default_timeout(15000)
    page.goto(Path("dist/Novelume.html").resolve().as_uri())
    click, value = page.click, page.evaluate
    page.wait_for_selector("#create")
    assert page.locator(".tile").count() == 0
    click("#create")
    page.fill("[name=title]", "First book")
    page.fill("textarea", "\n\n".join(
        f"# Chapter {i}\n" + "The sky was full of stars. " * 120 for i in range(4)))
    click("#editor button")
    click(".tile")
    page.wait_for_selector("#spread")
    assert value("columns===2")
    original = value("total()")
    frame = page.locator("#spread").bounding_box()
    x = frame["x"] + frame["width"] - 12
    y = frame["y"] + frame["height"] - 12
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x - 240, y - 35, steps=6)
    assert value("document.querySelector('.reverse').style.transform.includes('matrix')")
    assert value("document.querySelector('.turn').offsetWidth > 100")
    page.mouse.up()
    page.wait_for_function("index===2 && !folding")
    click("#mark")
    click("#type")
    page.locator(".slider input").fill("27")
    click("[data-theme=Night]")
    click("#close")
    page.wait_for_function(f"total()>{original}")
    assert value("getComputedStyle(document.querySelector('article')).fontSize") == "27px"
    click("#reader [data-action=settings]")
    toggle = lambda key: click(f'[data-setting="{key}"]')
    toggle("still")
    assert value("prefs.still && !prefs.animated")
    toggle("animated")
    assert value("!prefs.still && prefs.animated")
    for key in ["clear", "airy", "contrast", "big", "guide", "sparks"]:
        toggle(key)
    assert value("prefs.clear && prefs.airy && prefs.contrast && prefs.big")
    assert value("scrolling() && !prefs.sparks && !document.querySelector('#guide').hidden")
    assert value("getComputedStyle(document.querySelector('article')).fontFamily.includes('Clear')")
    if page.locator("[data-setting=awake]").is_enabled():
        toggle("awake")
        page.wait_for_function("!requesting")
        print("Wake lock granted:", value("Boolean(lock && !lock.released)"))
    click("#reset")
    click("#close")
    assert value("prefs.size===18 && prefs.mode==='book'")
    click("#toc")
    click("#showMarks")
    click("#marks button")
    assert value("index===2")
    click("#back")
    page.reload()
    click(".tile")
    page.wait_for_function("index===2 && current.marks.length===1")
    click("#back")
    print("Page folds, text size, settings, bookmarks and resume passed.")
    page.set_input_files("#files", fixtures(folder))
    page.click("#acceptBooks")
    page.wait_for_function("library.length===3")
    page.locator(".tile").filter(has_text="Voyage").click()
    page.wait_for_selector("article")
    assert "Sunset" in page.inner_text("#spread")
    click("#back")
    page.locator(".tile").filter(has_text="Atlas").click()
    page.wait_for_selector(".facsimile canvas")
    click("#type")
    page.locator(".slider input").fill("150")
    page.wait_for_function("zoomed() && columns===1")
    page.locator(".slider input").fill("100")
    click("#reflow")
    page.wait_for_function("current.reflow && sourceText.includes('The star atlas')")
    click("#original")
    click("#close")
    click("#scrollMode")
    page.wait_for_selector(".stack canvas")
    click("#bookMode")
    page.set_viewport_size({"width": 390, "height": 844})
    page.wait_for_function("columns===1 && pageW<390")
    assert value("document.documentElement.scrollWidth<=innerWidth")
    click("#back")
    click("#sort")
    click("summary:has-text('Backup')")
    with page.expect_download() as dl:
        click("#backup")
    backup = folder / "copy.json"
    dl.value.save_as(backup)
    click("#close")
    page.set_input_files("#import", backup)
    page.wait_for_function("library.length===6")
    click("#sort")
    click("#selectBooks")
    page.locator(".tile").first.click()
    click("#singleDetails")
    click("#editSpine")
    click("#delete")
    page.wait_for_function("library.length===5")
    assert not errors, errors
    print("PDF, EPUB, zoom, text extraction, phone layout and backups passed.")


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as temp, sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"),
                                     args=os.getenv("BROWSER_FLAGS", "").split())
        test_reader(browser.new_page(viewport={"width": 1440, "height": 900}), Path(temp))
        browser.close()
