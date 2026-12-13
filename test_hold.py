"""Exercise touch holds and the browser-generated release click in all layouts."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright


def exercise(page):
    page.set_default_timeout(6000)
    page.goto(Path("dist/Novelume.html").resolve().as_uri())
    page.wait_for_selector("#create")
    ev = page.evaluate
    ev("""async()=>{
      for(let i=0;i<20;i++)await storeBook(newBook('Volume '+i,'txt'),new Blob(['Chapter A']));
      await refresh()
    }""")
    client = page.context.new_cdp_session(page)

    def touch(action, offset=0):
        client.send("Input.dispatchTouchEvent", {
            "type": action, "touchPoints": [] if action == "touchEnd" else [dict(x=x, y=y+offset)]
        })

    for view in range(4):
        ev(f"prefs.view={view};renderShelf()")
        page.wait_for_timeout(240)
        tile = page.locator(".tile").nth(7)
        tile.evaluate("el=>el.scrollIntoView({block:'center'})")
        page.wait_for_timeout(200)
        box = tile.bounding_box()
        x = box["x"] + box["width"]/2
        y = box["y"] + box["height"]/2
        touch("touchStart")
        page.wait_for_timeout(680)
        touch("touchEnd")
        page.wait_for_timeout(150)
        assert ev("picking && picked.size===1 && !current")
        selected = ev("[...picked][0]")
        page.tap("#singleRename")
        assert ev("document.activeElement===document.querySelector('#renameForm input')")
        title = "Renamed volume " + str(view)
        page.fill("#renameForm input", title)
        page.tap("#renameForm button")
        page.wait_for_function("!picking && !panel.open")
        assert page.evaluate("async id=>(await listBooks()).find(b=>b.id===id).title", selected) == title
        assert page.evaluate("async id=>(await getFile(id)).size>0", selected)
        page.wait_for_timeout(200)
        touch("touchStart")
        touch("touchMove", -55)
        page.wait_for_timeout(600)
        touch("touchEnd")
        assert ev("!picking && !current")


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
        exercise(browser.new_page(viewport={"width": 360, "height": 780}, is_mobile=True, has_touch=True))
        browser.close()
    print("Touch hold, direct rename and swipe cancellation passed.")
