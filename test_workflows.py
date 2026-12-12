"""Library gestures, import destinations and reader navigation on the bundled page."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from test_reader import fixtures
import os
import tempfile


def exercise(page, temp):
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.set_default_timeout(6000)
    page.goto(Path("dist/Novelume.html").resolve().as_uri())
    ev, wait, click = page.evaluate, page.wait_for_function, page.click
    page.wait_for_selector("#create")
    files = fixtures(temp)
    page.set_input_files("#files", files)
    assert page.locator("#importRoom option:checked").inner_text() == "My Books"
    click("#cancelImport")
    assert ev("library.length===0")
    page.set_input_files("#files", files)
    page.select_option("#importRoom", "Light Novels")
    click("#individual summary")
    page.locator(".perFile").last.select_option("Web Novels")
    click("#acceptBooks")
    wait("library.length===2")
    assert ev("library.find(b=>b.kind==='pdf').room==='Light Novels'")
    assert ev("library.find(b=>b.kind==='epub').room==='Web Novels'")
    for view in range(4):
        ev(f"prefs.view={view};renderShelf()")
        page.wait_for_timeout(200)
        tile = page.locator(".tile").first
        tile.scroll_into_view_if_needed()
        box = tile.bounding_box()
        page.mouse.move(box["x"] + box["width"]/2, box["y"]+42)
        page.mouse.down()
        page.wait_for_timeout(600)
        page.mouse.up()
        assert ev("picking && picked.size===1 && !current && !$('#singleDetails').hidden")
        page.locator(".tile").last.click()
        assert ev("picked.size===2")
        click("#cancelPick")
    ev("prefs.view=0;renderShelf()")
    page.locator(".tile").filter(has_text="Atlas").click()
    wait("!!document.querySelector('.facsimile canvas')")
    ev("go(4)")
    click("#toc")
    click("#sections button")
    assert ev("index===4")
    click("#back")
    page.set_input_files("#files", {"name": "One very long book with an unusually long title that should be clipped.md",
                         "mimeType": "text/plain", "buffer": b"# Only chapter\n" + b"A long road. "*1200})
    page.select_option("#importRoom", "*")
    page.fill("#destinationName", "Reading now")
    click("#acceptBooks")
    wait("prefs.room==='Reading now' && activeBooks().length===1")
    click(".tile")
    wait("total()>6 && !!document.querySelector('article')")
    ev("go(5)")
    click("#toc")
    click("#sections button")
    assert ev("index===5")
    click("#scrollMode")
    ev("stage.scrollTop=3.36*(pageH+12)")
    page.wait_for_timeout(380)
    pos = ev("stage.scrollTop")
    click("#toc")
    click("#sections button")
    assert ev("stage.scrollTop") == pos
    click("#toc")
    click("#searchBook")
    click("#panelBack")
    click("#journal")
    click("#newEntry")
    page.fill("#record textarea", "A clue worth remembering.")
    click("#record .primary")
    page.wait_for_selector(".note")
    assert ev("$('#panel').scrollWidth<=$('#panel').clientWidth")
    page.fill("#findNote", "clue")
    click(".noteEdit")
    assert ev("novelumeBack() && $('#findNote').value==='clue'")
    click("#panelBack")
    assert ev("!!$('#chapterList')")
    click("#annotate")
    click("#annotateBack")
    assert ev("!selecting && panel.open && !!$('#chapterList')")
    assert not errors, errors
    print("Hold selection, batch imports, journal navigation, PDF and single chapter resume passed.")


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as temp, sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
        exercise(browser.new_page(viewport={"width": 390, "height": 844}, has_touch=True), Path(temp))
        browser.close()
