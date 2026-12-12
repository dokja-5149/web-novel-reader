"""Legacy IndexedDB and encrypted transfer regression, using an in-memory HTTPS stand-in."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright


def storage(page):
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.on("dialog", lambda dialog: dialog.accept())
    page.set_default_timeout(7000)
    page.goto(Path("dist/Novelume.html").resolve().as_uri())
    ev = page.evaluate
    page.wait_for_selector("#create")
    ev("""async()=>{
      const book={id:uid(),kind:'txt',author:'A',title:'Legacy',position:12,marks:[12],last:10,percent:10};
      await storeBook(book,new Blob(['Earlier text '.repeat(300)]));
      localStorage.setItem('novelume-prefs',JSON.stringify({theme:'Night',size:23}));
    }""")
    page.reload()
    page.wait_for_selector(".tile")
    assert ev("prefs.size===23 && library[0].marks[0]===12 && library[0].position===12")
    ev("""async()=>{
      const b=library[0];
      Object.assign(b,{entries:[{body:'Moon'}],sessions:[{ms:321}],collection:'Legacy',labels:{12:'Start'},crops:{all:[0,1,2,3]},options:{size:19}});
      await saveMeta(b);
      await restore(new Blob([JSON.stringify(await snapshot())]));
    }""")
    assert ev("""library.length===2 && library[0].id!==library[1].id &&
       library.every(b=>b.collection==='Legacy' && b.entries[0].body==='Moon' &&
       b.labels[12]==='Start' && b.crops.all[3]===3 && b.sessions[0].ms===321 && b.options.size===19)""")
    ev("""()=>{
      window.remoteBlob=null;
      window.fetch=async(url,opts)=>{
        if(opts.method!=='PUT')return remoteBlob?new Response(remoteBlob,{headers:{ETag:'"abc"'}}):new Response('',{status:404});
        if(window.rejectWrite)return new Response('',{status:412});
        if(opts.headers[remoteBlob?'If-Match':'If-None-Match']!==(remoteBlob?'"abc"':'*'))throw Error('Missing condition');
        window.remoteBlob=opts.body;
        return new Response('',{status:200});
      };
      syncDialog()
    }""")
    for name, value in [("url", "https://example.invalid/vault"), ("token", "dummy"), ("password", "temporary passphrase")]:
        page.fill(f"#remote [name={name}]", value)
    page.click("#remote button")
    page.wait_for_function("document.querySelector('#syncStatus').textContent.startsWith('Synced')")
    assert ev("async()=>!(await remoteBlob.text()).includes('Earlier text')")
    ev("window.rejectWrite=true")
    page.click("#remote button")
    page.wait_for_function("document.querySelector('#syncStatus').textContent.includes('Retry sync')")
    assert ev("library.length===2")
    assert not errors, errors
    print("Legacy books, extended restore, encrypted write and conditional conflict passed.")


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
        storage(browser.new_page())
        browser.close()
