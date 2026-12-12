"""Exercise real IndexedDB, multi-select and responsive spines in the offline bundle."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright


def exercise(page):
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.on("dialog", lambda d: d.accept())
    page.set_default_timeout(6500)
    click, ev, wait = page.click, page.evaluate, page.wait_for_function
    page.goto(Path("dist/Novelume.html").resolve().as_uri())
    page.wait_for_selector("#create")
    ev("""async()=>{
      for(let i=0;i<21;i++){
        const b=newBook('Book '+i,'txt');
        b.position=13;b.marks=[13];b.entries=[{body:'Keep me'}];
        await storeBook(b,new Blob(['A long story '+i]));
      }
      await refresh();
    }""")
    click("#sort")
    page.select_option("#room", "")
    assert page.locator(".tile").count() == 21
    click("#sort")
    page.select_option("#shelfView", "3")
    click("#close")
    assert ev("all('.spineRow').map(r=>r.childElementCount)") == [10, 10, 1]
    click("#sort")
    click("#selectBooks")
    page.locator(".spine").nth(1).click()
    page.locator(".spine").nth(7).click(modifiers=["Shift"])
    assert ev("picked.size===7")
    click("#pickAll")
    page.fill("#query", "Book 1")
    assert ev("picked.size") == 11
    click("#batchMove")
    page.select_option("#moveBooks select", "Web Novels")
    click("#moveBooks button")
    wait("prefs.room==='Web Novels'")
    assert ev("activeBooks().every(b=>b.marks[0]===13&&b.entries[0].body==='Keep me'&&b.position===13)")
    page.reload()
    wait("activeBooks().length===11 && prefs.view===3")
    page.set_viewport_size({"width": 390, "height": 844})
    wait("document.querySelector('.spineRow').childElementCount===7")
    click("#sort")
    page.select_option("#density", "10")
    click("#close")
    assert ev("document.documentElement.scrollWidth<=innerWidth && $('.spineRow').childElementCount===10")
    click("#sort")
    click("#selectBooks")
    page.locator(".spine").first.click()
    click("#sort")
    page.select_option("#shelfView", "2")
    click("#close")
    assert ev("picked.size===1 && all('.chosen').length===1")
    click("#pickAll")
    click("#batchEdit")
    page.select_option("#batchForm [name=status]", "On Hold")
    page.fill("#batchForm [name=collection]", "Next")
    click("#batchForm button")
    wait("activeBooks().every(b=>b.status==='On Hold'&&b.collection==='Next')")
    click("#sort")
    click("#selectBooks")
    click("#pickAll")
    click("#batchDelete")
    click("#keepBooks")
    assert ev("library.length===21")
    page.fill("#query", "Book 10")
    assert ev("picked.size===1")
    doomed = ev("[...picked][0]")
    click("#batchDelete")
    click("#confirmDelete")
    wait("library.length===20")
    assert not page.evaluate("async id=>!!(await getFile(id))", doomed)
    assert ev("activeBooks().length===10")
    click("#sort")
    click("#libraries")
    page.fill("#newRoom input", "Read later")
    click("#newRoom button")
    wait("prefs.room==='Read later'")
    page.set_input_files("#files", {"name": "Bright.txt", "mimeType": "text/plain", "buffer": b"Sunrise."})
    page.click("#acceptBooks")
    wait("activeBooks().length===1")
    click("#sort")
    click("#libraries")
    page.locator(".roomRow").filter(has_text="Read later").locator(".renameRoom").click()
    page.fill("#renameRoom input", "Fiction")
    click("#renameRoom button")
    wait("prefs.room==='Fiction' && activeBooks().length===1")
    click("#sort")
    click("#libraries")
    page.check('.roomRow input[value="Fiction"]')
    page.check('.roomRow input[value="Web Novels"]')
    click("#roomActions")
    page.select_option("#roomTarget", "Light Novels")
    click("#removeRooms")
    wait("rooms.length===1 && activeBooks().length===11")
    assert ev("library.length===21 && rooms[0]==='Light Novels'")
    ev("""async()=>{const data=await snapshot();data.libraries.push('Empty');
        await restore(new Blob([JSON.stringify(data)]));}""")
    assert ev("rooms.includes('Empty') && activeBooks().length===22")
    assert not errors, errors
    print("Library moves, scoped edits, confirmed deletion, rename, merge, backup and spines passed.")


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
        exercise(browser.new_page(viewport={"width": 1280, "height": 850}))
        browser.close()
