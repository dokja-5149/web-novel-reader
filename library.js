const esc = (s) =>
  String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const uid = () => crypto.randomUUID();
const db = new Promise((resolve, reject) => {
  const req = indexedDB.open("novelume", 1);
  req.onupgradeneeded = () => {
    for (const store of ["books", "files"]) req.result.createObjectStore(store);
  };
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
});
async function transaction(stores, fn, mode = "readwrite") {
  const tx = (await db).transaction(stores, mode);
  return new Promise((resolve, reject) => {
    tx.onabort = () => reject(tx.error);
    let req;
    try {
      req = fn(...stores.map((s) => tx.objectStore(s)));
    } catch (err) {
      tx.abort();
      reject(err);
      return;
    }
    tx.oncomplete = () => resolve(req?.result);
  });
}
const getFile = (id) => transaction(["files"], (s) => s.get(id), "readonly");
const listBooks = () => transaction(["books"], (s) => s.getAll(), "readonly");
const saveMeta = (b) => transaction(["books"], (s) => s.put(b, b.id));
async function storeBook(b, file) {
  await transaction(["books", "files"], (books, files) => {
    books.put(b, b.id);
    files.put(file, b.id);
    if (b.room && !rooms.includes(b.room)) {
      const names = files.get(catalogKey);
      names.onsuccess = () =>
        files.put(roomList(names.result ?? starterRooms, [b]), catalogKey);
    }
  });
}
async function deleteBook(b) {
  if (!confirm("Remove “" + b.title + "” and its bookmarks from this browser?"))
    return;
  await transaction(["books", "files"], (books, files) => {
    books.delete(b.id);
    files.delete(b.id);
  });
  panel.close();
  await refresh();
}
function newBook(title, kind) {
  return {
    id: uid(),
    title,
    kind,
    author: "",
    marks: [],
    added: Date.now(),
    last: Date.now(),
    position: 0,
    percent: 0,
  };
}
async function download(blob, name) {
  if (window.Capacitor?.isNativePlatform?.())
    return Capacitor.Plugins.Reading.saveFile({
      name,
      data: (await dataURL(blob)).split(",")[1],
    });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
function dataURL(blob) {
  return new Promise((ok, no) => {
    const r = new FileReader();
    r.onload = () => ok(r.result);
    r.onerror = no;
    r.readAsDataURL(blob);
  });
}
async function snapshot() {
  const entries = [];
  for (const meta of await listBooks())
    entries.push({ meta, file: await dataURL(await getFile(meta.id)) });
  const preferences = { ...prefs };
  for (const k of [
    "haptic",
    "volumeKeys",
    "voice",
    "awake",
    "statistics",
    "battery",
    "quality",
  ])
    delete preferences[k];
  return {
    novelume: 1,
    entries,
    preferences,
    libraries: roomList(
      rooms,
      entries.map((e) => e.meta),
    ),
  };
}
async function backup() {
  await download(
    new Blob([JSON.stringify(await snapshot())], {
      type: "application/json",
    }),
    "Novelume.json",
  );
}
function validCover(v) {
  return (
    typeof v === "string" &&
    /^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(v)
  );
}
async function restore(file, sync = false) {
  const data = JSON.parse(await file.text());
  let list = [];
  if (Array.isArray(data)) {
    for (const b of data) {
      const m = newBook(String(b.title), "story");
      m.author = String(b.by || "");
      if (validCover(b.cover)) m.cover = b.cover;
      list.push([
        m,
        new Blob([
          b.chapters.map((c) => "# " + c.name + "\n" + c.text).join("\n\n"),
        ]),
      ]);
    }
  } else if (data.novelume === 1) {
    for (const { meta: m, file: src } of data.entries) {
      if (
        !["pdf", "epub", "txt", "md", "story"].includes(m.kind) ||
        typeof m.title !== "string" ||
        !/^data:[^,]*;base64,/.test(src)
      )
        throw Error("Invalid backup");
      const meta = newBook(m.title, m.kind);
      meta.room = validRoom(m.room) ? m.room : "";
      if (sync) {
        if (!/^[a-f0-9-]{36}$/i.test(m.id)) throw Error("Invalid sync ID");
        meta.id = m.id;
      }
      Object.assign(meta, {
        author: String(m.author || ""),
        cover: validCover(m.cover) ? m.cover : "",
        position: Number(m.position) || 0,
        percent: Math.min(100, Math.max(0, Number(m.percent) || 0)),
        marks: (m.marks || []).filter((n) => Number.isInteger(n) && n >= 0),
        reflow: !!m.reflow,
      });
      for (const key of [
        "added",
        "opened",
        "completed",
        "scrollOffset",
        "textOffset",
      ])
        if (Number.isFinite(m[key])) meta[key] = m[key];
      for (const key of [
        "status",
        "collection",
        "folder",
        "genre",
        "category",
        "series",
        "description",
        "tags",
        "constellation",
        "star",
        "digest",
      ])
        if (typeof m[key] === "string") meta[key] = m[key];
      for (const key of ["favorite", "pinned"]) meta[key] = !!m[key];
      for (const key of ["entries", "sessions", "customChapters"])
        if (Array.isArray(m[key]))
          meta[key] = m[key].filter((x) => x && typeof x === "object");
      for (const key of ["crops", "options", "labels", "chapterPlaces"])
        if (m[key] && typeof m[key] === "object") meta[key] = m[key];
      list.push([
        meta,
        new Blob([
          Uint8Array.from(atob(src.split(",")[1]), (c) => c.charCodeAt(0)),
        ]),
      ]);
    }
  } else throw Error("Choose a Novelume or Seven Winds JSON backup.");
  await transaction(["books", "files"], (books, files) => {
    const imported = Array.isArray(data.libraries) ? data.libraries : [];
    const catalog = files.get(catalogKey);
    catalog.onsuccess = () =>
      files.put(
        roomList(
          [...(catalog.result ?? starterRooms), ...imported],
          list.map(([m]) => m),
        ),
        catalogKey,
      );
    for (const [m, f] of list) {
      books.put(m, m.id);
      files.put(f, m.id);
    }
  });
  if (
    data.preferences &&
    (sync ||
      confirm("Also restore appearance and reading settings on this device?"))
  ) {
    for (const key of Object.keys(defaults)) {
      if (
        acceptableSetting(key, data.preferences[key]) &&
        !["haptic", "volumeKeys", "awake"].includes(key)
      )
        prefs[key] = data.preferences[key];
    }
    applyComfort();
    savePrefs();
  }
  await refresh();
  notify(list.length + " books restored");
}
