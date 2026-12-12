"""Regression checks against the offline production bundle."""
import os
import tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
from test_reader import fixtures


def upgrade(page, folder):
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.on("dialog", lambda dialog: dialog.accept())
    page.set_default_timeout(6000)
    page.goto(Path("dist/Novelume.html").resolve().as_uri())
    ev, click, wait = page.evaluate, page.click, page.wait_for_function
    page.wait_for_selector("#create")
    book = folder / "Voyager.md"
    book.write_text("\n".join("# Chapter %d\n" % i + "A winter moon. " * 100 for i in range(25)))
    page.set_input_files("#files", [book, *fixtures(folder)])
    page.click("#acceptBooks")
    wait("library.length===3")
    for i in [1, 2, 0]:
        click("#sort")
        page.select_option("#shelfView", str(i))
        click("#close")
        page.reload()
        wait(f"prefs.view==={i} && library.length===3")
        assert page.locator(".tile").count() == 3
    page.fill("#query", "Voyager")
    click("#sort")
    click("#selectBooks")
    click(".tile")
    click("#singleDetails")
    click("#renameSpine")
    page.fill("#renameForm input", "Voyager revised")
    click("#renameForm button")
    click("#sort")
    click("#selectBooks")
    click(".tile")
    click("#singleDetails")
    click("#editSpine")
    click("#editor summary")
    page.fill("[name=collection]", "Winter")
    page.select_option("[name=status]", "Completed")
    click("#editor .primary")
    wait("library.some(b=>b.collection==='Winter')")
    click("#sort")
    click("summary:has-text('Reading history')")
    click("#skyButton")
    click("#skyMap button")
    click("#starBook button")
    page.wait_for_selector("#spread")
    click("#toc")
    click("#searchBook")
    page.fill("#lookup input", "winter")
    click("#lookup button")
    click("#results button:nth-child(3)")
    assert ev("foundRange.start>0")
    click("#toc")
    click("#annotate")
    ev("""()=>{const r=new Range(),a=document.querySelector('article').firstChild;
       r.setStart(a,1);r.setEnd(a,6);getSelection().addRange(r)}""")
    click("#highlight")
    page.fill("#record textarea", "Favourite line")
    click("#record .primary")
    page.wait_for_selector(".note")
    assert ev("current.entries[0].passage.length===5")
    click("#close")
    click("#reader [data-action=settings]")
    click("#advanced")
    click("#perBook")
    page.select_option('[data-pref=layout]', "Single")
    page.select_option('[data-pref=world]', "Snowfall")
    page.fill('[data-pref=paragraph]', "5")
    page.locator('[data-pref=paragraph]').press("Tab")
    click("#close")
    assert ev("columns===1 && prefs.paragraph===5")
    page.wait_for_timeout(250)
    for effect in ["Curl", "Fade", "Vertical", "Horizontal", "Instant"]:
        start = ev("index")
        ev(f"prefs.transition='{effect}';prefs.speed=150;turn(1)")
        wait(f"!folding && index==={start+1}")
    click("#full")
    wait("immersive && document.fullscreenElement!==null")
    page.wait_for_timeout(250)
    before = ev("index")
    click("#spread")
    wait("!document.querySelector('#reader').classList.contains('quiet')")
    assert ev("index") == before
    click("#full")
    wait("!immersive")
    click("#back")
    assert ev("prefs.paragraph===0")
    page.fill("#query", "Atlas")
    click(".tile")
    page.wait_for_selector(".facsimile canvas")
    click("#type")
    click("#crop")
    click("#detect")
    click("#one")
    wait("current.crops[0].some(v=>v>0)")
    page.mouse.move(500, 400)
    page.keyboard.down("Control")
    page.mouse.wheel(0, -100)
    page.keyboard.up("Control")
    wait("zoomed()")
    click("#back")
    assert ev("""async()=>{const blob=await seal({id:'moon'},'0123456789abcdef');
      const data=await blob.arrayBuffer();
      try{await unseal(data,'wrong');return false}catch{}
      return (await unseal(data,'0123456789abcdef')).id==='moon'}""")
    assert not errors, errors
    print("Views, metadata, constellation, selection, journal, search, transitions, fullscreen, crop, wheel zoom and encryption passed.")


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as temp, sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
        upgrade(browser.new_page(viewport={"width": 1440, "height": 900}), Path(temp))
        browser.close()
