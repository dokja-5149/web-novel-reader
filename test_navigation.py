"""Check uncluttered shelves and narration with offline fixture voices."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

VOICES = [
    {"name": "hi-in-x-xxx-local", "lang": "hi-IN"},
    {"name": "de-de-x-yyy-local", "lang": "de-DE"},
    {"name": "en-us-x-aaa-local", "lang": "en-US"},
    {"name": "en-us-x-bbb-local", "lang": "en-US"},
    {"name": "en-gb-x-ccc-local", "lang": "en-GB"},
]


def exercise(browser, width, native):
    page = browser.new_page(viewport={"width": width, "height": 800},
                            is_mobile=native, has_touch=native)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.set_default_timeout(5000)
    page.add_init_script("window.voices=" + repr(VOICES) + ";")
    if native:
        page.add_init_script("""window.Capacitor={
          isNativePlatform:()=>true,getPlatform:()=>'android',
          Plugins:{Reading:{controls:()=>{},addListener:()=>{},silence:()=>{},
            voices:async()=>({voices:window.voices}),read:async v=>window.chosen=v.voice}}};""")
    else:
        page.add_init_script("""Object.defineProperty(window,'speechSynthesis',{value:{
          getVoices:()=>window.voices,cancel:()=>{},speak:u=>window.chosen=u.voice.name}});
          window.SpeechSynthesisUtterance=class {};""")
    page.goto(Path("dist/Novelume.html").resolve().as_uri())
    click = page.tap if native else page.click
    page.set_input_files("#files", {"name": "Story.md", "mimeType": "text/plain",
                                    "buffer": b"# A\nClouds\n# B\nMoon\n# C\nSun"})
    click("#acceptBooks")
    page.wait_for_selector(".tile")
    assert page.locator("#home #shelfTools,#home .manage,#home .rename").count() == 0
    click("#sort")
    assert not page.locator("#density").is_visible()
    page.select_option("#shelfView", "3")
    assert page.locator("#density").is_visible()
    click("#close")
    assert page.locator(".spineItem button").count() == 1
    click(".spine")
    click("#toc")
    assert page.locator(".tocEntry").first.is_visible()
    assert page.evaluate("document.querySelector('#panel').scrollWidth<=document.querySelector('#panel').clientWidth")
    assert page.locator("#sections small").all_text_contents() == ["p. 1", "p. 2", "p. 3"]
    click("#showMarks")
    assert page.locator("#nameMark").is_visible()
    click("#showChapters")
    page.locator(".tocEntry").nth(2).click()
    assert "Sun" in page.inner_text("#spread")
    click("#toc")
    click("#narrate")
    langs = page.locator("#voiceLanguage option").all_text_contents()
    assert langs == ([] if native else ["System default"]) + ["English", "German", "Hindi"]
    page.select_option("#voiceLanguage", "English")
    assert page.locator("#voiceVariant option").all_text_contents() == [
        "United Kingdom", "United States · Voice 1", "United States · Voice 2"]
    page.select_option("#voiceLanguage", "Hindi")
    assert not page.locator("#voiceVariant").is_visible()
    assert "hi-in-x" not in page.inner_text("#inside")
    click("#play")
    page.wait_for_function("window.chosen==='hi-in-x-xxx-local'")
    click("#toc")
    click("#narrate")
    assert page.locator("#voiceLanguage").input_value() == "Hindi"
    click("#pause")
    assert not errors, errors
    page.close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
        for w in [320, 390, 1366]:
            exercise(browser, w, w < 600)
        browser.close()
    print("Shelf, chapter tabs, navigation and voice mapping passed.")
