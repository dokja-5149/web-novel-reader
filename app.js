const panel = $("#panel");
let timer,
  resizeTimer,
  library = [],
  ordering = prefs.ordering;
function notify(text) {
  clearTimeout(timer);
  const toast = $("#toast");
  const host = panel.open ? panel : document.body;
  if (toast.parentElement !== host) host.append(toast);
  toast.textContent = text;
  $("#toast").hidden = false;
  timer = setTimeout(() => ($("#toast").hidden = true), 3300);
}
function popup(html, style = "") {
  panel.className = style;
  $("#inside").innerHTML = html;
  if (!panel.open) panel.showModal();
  panel.scrollTop = 0;
  nativeControls();
}
panel.addEventListener("close", () => {
  nativeControls();
  if (current) chromeVisible(true);
});
$("#close").onclick = () => panel.close();
panel.onclick = (e) => {
  if (e.target === panel) {
    const r = panel.getBoundingClientRect();
    if (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    )
      panel.close();
  }
};
window.addEventListener("unhandledrejection", (e) => {
  notify(
    e.reason?.message || "Something went wrong. Try opening the file again.",
  );
  console.error(e.reason);
});
function addMenu() {
  popup(
    '<h2>Add book</h2><button class="option" id="upload">' +
      icon("upload") +
      '<span>Import files<small>PDF, EPUB, TXT or Markdown</small></span></button><button class="option" id="write">' +
      icon("pen") +
      '<span>Write a story<small>Write or paste a novel with chapters</small></span></button><button id="restore">Restore library</button>',
  );
  $("#upload").onclick = () => $("#files").click();
  $("#write").onclick = () => edit();
  $("#restore").onclick = () => $("#import").click();
}
function menu() {
  popup(
    "<h2>My bookshelf</h2>" +
      '<button id="stats">Reading history</button><button id="skyButton">Constellation</button>' +
      libraryViews() +
      groups() +
      '<h4>Sort by</h4><div class="row">' +
      ["Recent", "Title", "Author", "Added", "Opened", "Progress", "Status"]
        .map(
          (s) =>
            '<button class="' +
            (s === ordering ? "active" : "") +
            '" data-order="' +
            s +
            '">' +
            s +
            "</button>",
        )
        .join("") +
      '</div><h4>Backups</h4><div class="row"><button id="backup" ' +
      (!library.length && !rooms.length ? "disabled" : "") +
      '>Export library</button><button id="restore">Restore library</button></div><p>Export includes all libraries and their books. Export a backup before clearing site data or switching devices.</p>',
  );
  bindViews();
  $("#stats").onclick = dashboard;
  $("#skyButton").onclick = constellation;
  $("#bulk").onclick = bulk;
  const facet = $('[data-pref="facet"]');
  facet.options[0].value = "";
  facet.options[0].textContent = "Any folder or group";
  facet.onchange = () => {
    prefs.facet = facet.value;
    savePrefs();
    renderShelf();
    panel.close();
  };
  $('[data-pref="group"]').onchange = (e) => {
    prefs.group = e.target.value;
    prefs.facet = "";
    savePrefs();
    renderShelf();
    panel.close();
  };
  for (const btn of all("[data-order]"))
    btn.onclick = () => {
      ordering = prefs.ordering = btn.dataset.order;
      savePrefs();
      renderShelf();
      panel.close();
    };
  $("#backup").onclick = backup;
  if (crypto.subtle) {
    $("#inside").insertAdjacentHTML(
      "beforeend",
      '<button id="sync">Encrypted sync</button>',
    );
    $("#sync").onclick = syncDialog;
  }
  $("#restore").onclick = () => $("#import").click();
}
async function edit(old = null) {
  const b = old ? structuredClone(old) : newBook("", "story");
  if (!old) b.room = prefs.room === "*" ? "" : prefs.room;
  const story = b.kind === "story",
    originalFile = old ? await getFile(b.id) : null;
  popup(
    "<h2>" +
      (old ? "Edit book" : "Write a story") +
      '</h2><form id="editor"><label>Title<input name="title" required maxlength="180" value="' +
      esc(b.title) +
      '"></label><label>Author<input name="author" value="' +
      esc(b.author) +
      '"></label><label>Cover image<input type="file" accept="image/*" name="art"></label>' +
      '<label>Library<select id="bookRoom" name="room">' +
      roomOptions(b.room || "") +
      "</select></label>" +
      metadataForm(b) +
      (story
        ? '<label>Story<small>Start a chapter with # followed by a space and a title.</small><textarea required name="text" placeholder="# Chapter One">' +
          esc(originalFile ? await originalFile.text() : "") +
          "</textarea></label>"
        : "") +
      '<div class="row"><button class="primary">Save ' +
      (story ? "story" : "book") +
      "</button>" +
      (old
        ? '<button type="button" id="export">Download</button><button type="button" id="delete">Delete</button>'
        : "") +
      "</div></form>",
  );
  if (old) {
    $("#delete").onclick = () => deleteBook(old);
    $("#export").onclick = () =>
      download(originalFile, old.title + "." + (story ? "txt" : old.kind));
  }
  $("#editor").onsubmit = async (e) => {
    e.preventDefault();
    const data = new FormData(e.target);
    b.title = data.get("title").trim();
    readMetadata(data, b);
    b.room = data.get("room");
    b.author = data.get("author").trim();
    if (!b.title || (story && !data.get("text").trim())) {
      alert("Please fill in the title and story.");
      return;
    }
    const art = data.get("art");
    if (art.size) {
      const img = await createImageBitmap(art),
        canvas = document.createElement("canvas");
      canvas.width = 540;
      canvas.height = 810;
      const k = Math.max(540 / img.width, 810 / img.height);
      canvas
        .getContext("2d")
        .drawImage(
          img,
          (540 - img.width * k) / 2,
          (810 - img.height * k) / 2,
          img.width * k,
          img.height * k,
        );
      b.cover = canvas.toDataURL("image/jpeg", 0.91);
      img.close();
    }
    b.last = Date.now();
    await storeBook(
      b,
      story
        ? new Blob([data.get("text")], { type: "text/plain" })
        : originalFile,
    );
    $("#query").value = "";
    panel.close();
    await refresh();
  };
}
function renameBook(book) {
  popup(
    '<h2>Rename book</h2><form id="renameForm"><label>Book name<input name="title" required maxlength="180" value="' +
      esc(book.title) +
      '"></label><button class="primary">Save name</button></form>',
  );
  $("#renameForm").onsubmit = async (e) => {
    e.preventDefault();
    const title = new FormData(e.target).get("title").trim();
    if (!title) return;
    const latest = (await listBooks()).find((b) => b.id === book.id);
    if (!latest) return;
    latest.title = title;
    await saveMeta(latest);
    panel.close();
    await refresh();
    notify("Book renamed");
  };
}
window.novelumeBack = () => {
  if (panel.open) {
    panel.close();
    return true;
  }
  if (!current && picking) {
    setPicking(false);
    return true;
  }
  if (selecting) {
    setSelectionMode(false);
    return true;
  }
  if (immersive) {
    endFocus();
    return true;
  }
  if (current) {
    leave();
    return true;
  }
  return false;
};
async function refresh() {
  const [books, names] = await Promise.all([listBooks(), getFile(catalogKey)]);
  library = books;
  rooms = roomList(names ?? starterRooms, books);
  if (prefs.room && prefs.room !== "*" && !rooms.includes(prefs.room))
    prefs.room = "*";
  ordering = prefs.ordering;
  if (
    prefs.facet &&
    !activeBooks().some((b) => facets(b).includes(prefs.facet))
  ) {
    prefs.facet = "";
    savePrefs();
  }
  renderShelf();
}
function renderShelf() {
  drawRooms();
  const search = $("#query").value.trim().toLowerCase();
  const books = filterBooks(search);
  syncSelection(books);
  $("#groupName").textContent =
    prefs.facet || (prefs.group === "All books" ? "My bookshelf" : prefs.group);
  $("#count").textContent = books.length;
  const shelf = $("#shelf");
  if (prefs.view === 3 && books.length) {
    renderSpines(books);
    return;
  }
  spineBooks = [];
  const hasBooks = activeBooks().length > 0;
  shelf.className = hasBooks
    ? ["grid", "grid wood", "grid compact"][prefs.view] || "grid"
    : "empty";
  if (!hasBooks) {
    shelf.innerHTML =
      '<div class="drop"><div class="upload">' +
      icon("upload") +
      '</div><h3>Bring your books here</h3><p>Drop PDF, EPUB, TXT or Markdown files here</p><div class="row"><button class="primary" id="browse">' +
      icon("plus") +
      'Choose files</button><button id="create">' +
      icon("pen") +
      "Write a story</button></div></div>";
    $("#browse").onclick = () => $("#files").click();
    $("#create").onclick = () => edit();
    return;
  }
  shelf.innerHTML = books.length ? "" : "<p>No matching books.</p>";
  for (const b of books) {
    const item = document.createElement("div");
    item.className = "item";
    item.innerHTML =
      '<button class="tile"><div class="cover" style="--h:' +
      ((b.title.charCodeAt(0) * 13 + b.title.length * 18) % 360) +
      '">' +
      (b.cover
        ? '<img loading="lazy" draggable="false" alt="" src="' +
          esc(b.cover) +
          '">'
        : "<div><span>✧</span>" +
          esc(b.title) +
          "<small>" +
          esc(b.author) +
          "</small></div>") +
      '<progress max="100" value="' +
      b.percent +
      '"></progress></div><b>' +
      esc(b.title) +
      "</b><small>" +
      esc(b.author || b.kind.toUpperCase()) +
      " · " +
      (b.percent ? b.percent + "%" : "Unread") +
      '</small></button><button class="manage" title="Edit book" aria-label="Edit book">' +
      icon("more") +
      "</button>";
    if (prefs.view === 2) {
      const info = document.createElement("small");
      info.textContent =
        (b.status || "Plan to Read") +
        " · " +
        (b.opened ? new Date(b.opened).toLocaleDateString() : "Never opened");
      item.querySelector(".tile").append(info);
    }
    bindTile(item, b);
    item.querySelector(".manage").onclick = () => edit(b);
    const rename = document.createElement("button");
    rename.className = "rename";
    rename.title = "Rename book";
    rename.setAttribute("aria-label", "Rename " + b.title);
    rename.textContent = "✎";
    rename.onclick = () => renameBook(b);
    item.append(rename);
    shelf.append(item);
  }
}
for (const el of all("[data-action]")) {
  el.onclick = el.dataset.action === "add" ? addMenu : comfort;
  el.setAttribute(
    "aria-label",
    el.dataset.action === "add" ? "Add book" : "Comfort",
  );
}
$("#query").oninput = renderShelf;
$("#sort").onclick = menu;
$("#files").onchange = (e) => {
  const files = [...e.target.files];
  e.target.value = "";
  if (files.length) importBooks(files);
};
$("#import").onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = "";
  if (file) {
    await restore(file);
    panel.close();
  }
};
document.ondragover = (e) => {
  e.preventDefault();
  if (!current) $("#shelf").classList.add("hover");
};
document.ondragleave = (e) => {
  if (!e.relatedTarget) $("#shelf").classList.remove("hover");
};
document.ondrop = (e) => {
  e.preventDefault();
  $("#shelf").classList.remove("hover");
  if (!current && e.dataTransfer.files.length)
    importBooks([...e.dataTransfer.files]);
};
$("#back").onclick = leave;
$("#toc").onclick = contents;
$("#mark").onclick = bookmark;
$("#type").onclick = appearance;
$("#full").onclick = async () => {
  if (native) return focusMode(!immersive);
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    notify("Fullscreen is unavailable here.");
  }
};
$("#jump").onclick = jumpMenu;
$("#prev").onclick = () => turn(-1);
$("#next").onclick = () => turn(1);
$("#progress").oninput = (e) => go(Number(e.target.value) - 1);
for (const mode of ["book", "scroll"])
  $("#" + mode + "Mode").onclick = () => {
    prefs.mode = mode;
    savePrefs();
    layout();
  };
document.onkeydown = (e) => {
  if (
    !current ||
    panel.open ||
    e.target.matches("input,textarea") ||
    e.altKey ||
    e.ctrlKey ||
    e.metaKey
  )
    return;
  if (
    e.key === prefs.nextKey ||
    e.key === "ArrowRight" ||
    e.key === "PageDown"
  ) {
    e.preventDefault();
    turn(1);
  }
  if (e.key === prefs.prevKey || e.key === "ArrowLeft" || e.key === "PageUp") {
    e.preventDefault();
    turn(-1);
  }
  if (e.key === "Home") go(0);
  if (e.key === "End") go(total() - 1);
  if (e.key === prefs.markKey) bookmark();
  if (e.key === prefs.fullKey) $("#full").click();
  if (
    (e.key === "Escape" || e.key === "Backspace") &&
    !document.fullscreenElement
  ) {
    e.preventDefault();
    window.novelumeBack();
  }
};
function queueLayout() {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (current) layout();
  }, 140);
}
window.onresize = () => {
  animateSky();
  queueLayout();
};
document.fonts.ready.then(() => {
  if (current) queueLayout();
});
applyComfort();
refresh();

if (window.Capacitor?.isNativePlatform?.()) {
  document.body.classList.add("native-app");
  const editable = (target) =>
    target instanceof Element &&
    !!target.closest('input, textarea, [contenteditable="true"]');
  document.addEventListener("contextmenu", (e) => {
    if (!editable(e.target) && !(selecting && e.target.closest("article")))
      e.preventDefault();
  });
  document.addEventListener("selectstart", (e) => {
    if (!editable(e.target) && !(selecting && e.target.closest("article")))
      e.preventDefault();
  });
  document.addEventListener("dragstart", (e) => {
    if (!editable(e.target) && !(selecting && e.target.closest("article")))
      e.preventDefault();
  });
}
