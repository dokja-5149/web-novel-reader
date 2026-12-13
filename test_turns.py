"""Replay short lower-corner swipes against an offline PDF."""
import os
import tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
from test_reader import fixtures


def exercise(page, folder):
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.set_default_timeout(6000)
    page.goto(Path("dist/Novelume.html").resolve().as_uri())
    page.set_input_files("#files", fixtures(folder)[0])
    page.tap("#acceptBooks")
    page.tap(".tile")
    page.wait_for_selector("#spread canvas")
    ev, wait = page.evaluate, page.wait_for_function
    session = page.context.new_cdp_session(page)
    box = page.locator("#spread").bounding_box()
    x = box["x"] + box["width"] * .77
    y = box["y"] + box["height"] * .92

    def swipe(*moves, cancel=False):
        def send(kind, points):
            session.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": points})
        send("touchStart", [dict(x=x, y=y)])
        for dx, dy in moves:
            send("touchMove", [dict(x=x+dx, y=y+dy)])
        page.wait_for_timeout(120)
        send("touchCancel" if cancel else "touchEnd", [])
        wait("!folding")

    assert ev("columns===1 && prefs.transition==='Curl'")
    swipe((-12, 1), (-22, 2))
    assert ev("index===1 && current.position===1"), ev("$('#jump').textContent")
    swipe((24, 1))
    assert ev("index===0")
    swipe((-70, 0), (-3, 0))
    swipe((-28, -71))
    swipe((-70, 0), cancel=True)
    assert ev("index===0 && !pointer")
    # Hold back the next bitmap until after release, as on a large uncached PDF.
    ev("""() => {
      window.originalCanvas = $('#spread canvas');
      const render = pdfCanvas;
      canvases.clear();
      const gate = new Promise(resolve => window.resumeRender = resolve);
      pdfCanvas = async (...args) => { await gate; return render(...args); };
      beginFold(1);
      folding.t = .55;
      releaseFold(false);
    }""")
    assert ev("!folding && originalCanvas === $('#spread canvas')")
    ev("beginFold(1); folding.t=.55; window.prepared=folding.next[0]; releaseFold()")
    assert ev("!!folding.ready && originalCanvas === $('#spread canvas') && !$('.turn')")
    ev("resumeRender()")
    wait("!folding && index===1")
    assert ev("prepared === $('#spread .paper') && $('#spread canvas').ariaLabel==='PDF page 2'")
    ev("prefs.layout='Double';prefs.singlePage=false;layout(2)")
    wait("columns===2 && document.querySelectorAll('#spread canvas').length===2")
    for direction in [1, -1]:
        ev("d => {beginFold(d);window.sheets=folding.next;releaseFold()}", direction)
        wait("!folding")
        assert ev("sheets.every((el,i)=>el===$('#spread').children[i] && +el.dataset.n===index+i && !el.style.clipPath && !el.style.transform)")
        assert ev("!$('.turn,.reverse,.shine') && document.querySelectorAll('#spread canvas').length===2")
    assert ev("index===2")
    print("Delayed PDF, retained canvases and both double-page directions passed.")
    assert not errors, errors
    print("Short forward and backward swipes, pullback, vertical movement and cancellation passed.")


if __name__ == "__main__":
    with sync_playwright() as pw, tempfile.TemporaryDirectory() as folder:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
        exercise(browser.new_page(viewport={"width": 360, "height": 800},
                                  is_mobile=True, has_touch=True), Path(folder))
        browser.close()
