let picking = false,
  visibleBooks = [];
const picked = new Set();
let rangeStart;
function setPicking(on) {
  picking = on;
  picked.clear();
  rangeStart = null;
  renderShelf();
}
function syncSelection(books) {
  visibleBooks = books;
  rangeStart = null;
  const available = new Set(books.map((b) => b.id));
  for (const id of picked) if (!available.has(id)) picked.delete(id);
  $("#selectionBar").hidden = !picking;
  document.body.classList.toggle("picking", picking);
  updatePicked();
}
function singleBook() {
  if (picked.size !== 1) return;
  return visibleBooks.find((book) => picked.has(book.id));
}
$("#singleRename").onclick = () => {
  const book = singleBook();
  if (book) renameBook(book);
};
$("#singleDetails").onclick = () => {
  const book = singleBook();
  if (!book) return;
  setPicking(false);
  bookDetails(book);
};
function updatePicked() {
  $("#singleRename").hidden = picked.size !== 1;
  $("#singleDetails").hidden = picked.size !== 1;
  $("#picked").textContent = picked.size + " of " + visibleBooks.length;
  $("#pickAll").textContent =
    picked.size === visibleBooks.length ? "Clear all" : "Select all";
  $("#pickAll").disabled = !visibleBooks.length;
  for (const el of all("#selectionBar [data-requires-selection],#batchEdit"))
    el.disabled = !picked.size;
}
function bindTile(item, b) {
  const tile = item.querySelector(".tile");
  tile.dataset.id = b.id;
  if (!picking) {
    tile.onclick = () => openBook(b);
    return;
  }
  item.classList.add("pickable");
  function update() {
    item.classList.toggle("chosen", picked.has(b.id));
    tile.setAttribute("aria-pressed", String(picked.has(b.id)));
    tile.setAttribute("aria-label", "Select " + b.title);
  }
  tile.onclick = (e) => {
    if (e.shiftKey && rangeStart) {
      const from = visibleBooks.findIndex((book) => book.id === rangeStart);
      const to = visibleBooks.indexOf(b);
      if (from >= 0 && to >= 0) {
        for (const book of visibleBooks.slice(
          Math.min(from, to),
          Math.max(from, to) + 1,
        ))
          picked.add(book.id);
        const y = window.scrollY;
        renderShelf();
        window.scrollTo(0, y);
        return;
      }
    }
    rangeStart = b.id;
    if (picked.has(b.id)) picked.delete(b.id);
    else picked.add(b.id);
    update();
    updatePicked();
  };
  update();
}
$("#cancelPick").onclick = () => setPicking(false);
$("#pickAll").onclick = () => {
  if (picked.size === visibleBooks.length) picked.clear();
  else visibleBooks.forEach((b) => picked.add(b.id));
  renderShelf();
};
document.addEventListener("keydown", (e) => {
  if (
    !picking ||
    panel.open ||
    current ||
    e.target.matches("input,textarea,select")
  )
    return;
  if (e.key === "Escape") setPicking(false);
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a") {
    e.preventDefault();
    visibleBooks.forEach((b) => picked.add(b.id));
    renderShelf();
  }
});
// Read each record in the same transaction as the write to retain recent progress.
async function editSelected(ids, apply, newName) {
  await transaction(["books", "files"], (store, files) => {
    if (newName) {
      const catalog = files.get(catalogKey);
      catalog.onsuccess = () =>
        files.put(
          roomList([...(catalog.result ?? rooms), newName], []),
          catalogKey,
        );
    }
    for (const id of ids) {
      const request = store.get(id);
      request.onsuccess = () => {
        const book = request.result;
        if (!book) return;
        apply(book);
        store.put(book, id);
      };
    }
  });
}
async function finishBatch(message) {
  picking = false;
  picked.clear();
  panel.close();
  await refresh();
  notify(message);
}
$("#batchEdit").onclick = () => {
  const book = singleBook();
  if (book) {
    setPicking(false);
    return edit(book);
  }
  const ids = [...picked];
  popup(
    "<h2>Edit " +
      ids.length +
      ' books</h2><form id="batchForm" class="roomForm"><label>Reading status<select name="status"><option value="">Keep current</option>' +
      statuses.map((s) => "<option>" + esc(s) + "</option>").join("") +
      "</select></label>" +
      ["favorite", "pinned"]
        .map(
          (key) =>
            "<label>" +
            (key === "favorite" ? "Favourite" : "Pinned") +
            '<select name="' +
            key +
            '"><option value="">Keep current</option><option value="yes">Yes</option><option value="no">No</option></select></label>',
        )
        .join("") +
      '<label>Collection<input name="collection" placeholder="Leave unchanged"></label><label class="choice">Clear collection<input type="checkbox" name="clear"></label><button class="primary">Apply changes</button></form>',
  );
  $("#batchForm").onsubmit = async (e) => {
    e.preventDefault();
    const data = new FormData(e.target);
    await editSelected(ids, (b) => {
      const status = data.get("status");
      if (status) {
        b.status = status;
        if (status === "Completed") b.completed ||= Date.now();
        else delete b.completed;
      }
      for (const key of ["favorite", "pinned"])
        if (data.get(key)) b[key] = data.get(key) === "yes";
      if (data.has("clear")) b.collection = "";
      else if (data.get("collection").trim())
        b.collection = data.get("collection").trim();
    });
    await finishBatch(ids.length + " books updated");
  };
};
$("#batchMove").onclick = () => {
  const ids = [...picked];
  const targets = rooms.filter((r) => r !== prefs.room);
  popup(
    "<h2>Move " +
      ids.length +
      ' books</h2><form id="moveBooks" class="roomForm"><label>Destination<select name="dest">' +
      roomOptions(targets[0] || "", targets) +
      '</select></label><label>Or create a library<input name="newName" maxlength="60" placeholder="New library name"></label><p>Bookmarks, notes and progress move with each book.</p><button class="primary">Move books</button></form>',
  );
  $("#moveBooks").onsubmit = async (e) => {
    e.preventDefault();
    const data = new FormData(e.target);
    const name = data.get("newName").trim();
    if (
      name &&
      (!newRoomAllowed(name) ||
        rooms.some((r) => r.toLowerCase() === name.toLowerCase()))
    )
      return notify("Choose a different name or select an existing library.");
    const dest = name || data.get("dest");
    await editSelected(ids, (b) => (b.room = dest), name);
    await finishBatch(ids.length + " books moved to " + roomLabel(dest));
    switchRoom(dest);
  };
};
$("#batchDelete").onclick = () => {
  const books = visibleBooks.filter((b) => picked.has(b.id));
  if (!books.length) return;
  popup(
    "<h2>Delete " +
      books.length +
      ' books?</h2><p>This permanently removes the selected files, progress, bookmarks, journals and notes from this device. Export a backup first if needed.</p><ul class="deletionList">' +
      books
        .map(
          (b) =>
            "<li>" + esc(b.title) + " · " + esc(roomLabel(b.room)) + "</li>",
        )
        .join("") +
      '</ul><div class="row"><button id="keepBooks">Cancel</button><button id="confirmDelete" class="danger">Delete permanently</button></div>',
  );
  $("#keepBooks").onclick = () => panel.close();
  $("#confirmDelete").onclick = async (e) => {
    e.target.disabled = true;
    try {
      await transaction(["books", "files"], (records, files) => {
        for (const b of books) {
          records.delete(b.id);
          files.delete(b.id);
        }
      });
      await finishBatch(books.length + " books deleted");
    } finally {
      e.target.disabled = false;
    }
  };
};

// Use a delegated gesture so a scrolled or replaced tile cannot open a stale book.
let heldBook;
function cancelHold() {
  if (heldBook) {
    clearTimeout(heldBook.timer);
    heldBook.tile.classList.remove("holding");
  }
  heldBook = null;
}
const holdShelf = $("#shelf");
let blockReleaseClick = false;
holdShelf.addEventListener(
  "click",
  (e) => {
    if (blockReleaseClick && e.detail) {
      blockReleaseClick = false;
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  },
  true,
);
holdShelf.addEventListener("pointerdown", (e) => {
  blockReleaseClick = false;
  cancelHold();
  const tile = e.target.closest(".tile");
  if (
    !tile ||
    !e.isPrimary ||
    e.button !== 0 ||
    picking ||
    current ||
    panel.open
  )
    return;
  const id = tile.dataset.id;
  tile.classList.add("holding");
  heldBook = {
    tile,
    id: e.pointerId,
    x: e.clientX,
    y: e.clientY,
    timer: setTimeout(() => {
      cancelHold();
      if (
        !tile.isConnected ||
        panel.open ||
        current ||
        picking ||
        document.hidden
      )
        return;
      const top = tile.getBoundingClientRect().top;
      blockReleaseClick = true;
      picked.clear();
      picked.add(id);
      picking = true;
      renderShelf();
      const selected = holdShelf.querySelector(".chosen .tile");
      if (selected) {
        window.scrollBy(0, selected.getBoundingClientRect().top - top);
        if (e.pointerType === "mouse") selected.focus({ preventScroll: true });
      }
      if (native && prefs.haptic) native.feedback();
    }, 500),
  };
});
document.addEventListener(
  "pointermove",
  (e) => {
    if (
      heldBook &&
      e.pointerId === heldBook.id &&
      Math.hypot(e.clientX - heldBook.x, e.clientY - heldBook.y) > 10
    )
      cancelHold();
  },
  { passive: true },
);
for (const event of [
  "pointerup",
  "pointercancel",
  "scroll",
  "visibilitychange",
])
  document.addEventListener(event, cancelHold, {
    capture: true,
    passive: true,
  });
window.addEventListener("blur", cancelHold);
holdShelf.addEventListener("contextmenu", (e) => {
  if (e.target.closest(".tile")) e.preventDefault();
});
holdShelf.addEventListener("dragstart", (e) => e.preventDefault());
