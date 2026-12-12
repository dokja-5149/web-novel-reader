"""Simulated Capacitor bridge in touch Chromium. Does not exercise Android OS code."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright


def test_touch(page):
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.add_init_script("""window.calls=[];
      window.Capacitor={isNativePlatform:()=>true,getPlatform:()=>'android',Plugins:{Reading:{
        controls:s=>calls.push(s), silence:()=>{}, addListener:()=>{},feedback:()=>calls.push('buzz')
      }}};""")
    page.set_default_timeout(5000)
    page.goto(Path("dist/Novelume.html").resolve().as_uri())
    tap, wait, ev = page.tap, page.wait_for_function, page.evaluate
    page.set_input_files("#files", {"name": "Dawn.txt", "mimeType": "text/plain",
                                    "buffer": b"Winter snow and stars. " * 550})
    page.tap("#acceptBooks")
    tap(".tile")
    wait("columns===1 && !!document.querySelector('article')")
    assert ev("getComputedStyle(document.querySelector('article')).userSelect==='none'")
    assert ev("document.documentElement.scrollWidth<=innerWidth")
    tap("#full")
    wait("calls.at(-1).immersive")
    page.wait_for_timeout(350)
    tap("#spread")
    wait("!document.querySelector('#reader').classList.contains('quiet')")
    assert ev("index===0")
    tap("#toc")
    tap("#annotate")
    wait("selecting")
    assert ev("getComputedStyle(document.querySelector('article')).userSelect==='text'")
    ev("contents()")
    assert ev("novelumeBack() && selecting && !panel.open")
    assert ev("novelumeBack() && !selecting && immersive")
    assert ev("novelumeBack() && !immersive && current!==null")
    page.set_viewport_size({"width": 844, "height": 390})
    wait("columns===2")
    assert ev("document.documentElement.scrollWidth<=innerWidth")
    assert ev("novelumeBack() && current===null")
    assert not ev("novelumeBack()")
    assert not errors, errors
    print("Simulated portrait, landscape, centre taps, selection and back priority passed.")


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
        test_touch(browser.new_page(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True))
        browser.close()
