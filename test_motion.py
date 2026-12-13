"""Check desktop hold-to-rename, cancellation, saved state and animation preferences."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os


def exercise(page):
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.set_default_timeout(6000)
    page.goto(Path("dist/Novelume.html").resolve().as_uri())
    ev = page.evaluate
    page.wait_for_selector("#create")
    ev("""async()=>{
      const book=newBook('Before','txt');
      book.marks=[8];book.position=8;book.room='Web Novels';
      await storeBook(book,new Blob(['My original text']));
      await refresh();
    }""")
    page.wait_for_timeout(500)
    assert ev("prefs.view=3;renderShelf();activeEffects.size>0")
    page.emulate_media(reduced_motion="reduce")
    page.wait_for_function("activeEffects.size===0")
    assert ev("prefs.view=0;renderShelf();activeEffects.size===0")
    page.emulate_media(reduced_motion="no-preference")
    assert ev("prefs.battery=true; prefs.view=2;renderShelf();activeEffects.size===0")
    ev("prefs.battery=false")
    page.locator(".tile").hover()
    page.mouse.down()
    page.wait_for_timeout(600)
    page.mouse.up()
    page.click("#batchEdit")
    assert page.input_value("#editor [name=title]") == "Before"
    page.click("#close")
    page.fill("#query", "Before")
    page.locator(".tile").hover()
    page.mouse.down()
    page.wait_for_timeout(600)
    page.mouse.up()
    page.click("#singleRename")
    page.fill("#renameForm input", "   ")
    page.click("#renameForm button")
    assert ev("panel.open && library[0].title==='Before'")
    page.click("#close")
    assert ev("picking && picked.size===1")
    page.click("#singleRename")
    page.fill("#renameForm input", "After")
    page.press("#renameForm input", "Enter")
    page.wait_for_function("!panel.open && library[0].title==='After'")
    page.reload()
    page.wait_for_selector(".tile")
    assert ev("library[0].marks[0]===8 && library[0].position===8 && library[0].room==='Web Novels'")
    assert ev("library[0].title==='After'")
    assert not errors, errors


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
        exercise(browser.new_page(viewport={"width": 1280, "height": 860}))
        browser.close()
    print("Desktop rename, persistence, reduced motion and battery checks passed.")
