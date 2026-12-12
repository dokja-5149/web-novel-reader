let pdfModule;
async function pdfDocument(file) {
  if (!pdfModule)
    pdfModule =
      import("https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs");
  const pdf = await pdfModule;
  pdf.GlobalWorkerOptions.workerSrc ||=
    "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs";
  const task = pdf.getDocument({
    data: await file.arrayBuffer(),
    isEvalSupported: false,
    useSystemFonts: true,
  });
  task.onPassword = (update) => {
    const answer = prompt("Enter the password for this PDF");
    if (answer === null) task.destroy();
    else update(answer);
  };
  return task.promise;
}
async function pdfCanvas(
  doc,
  num,
  width,
  canvas = document.createElement("canvas"),
) {
  const p = await doc.getPage(num + 1);
  const v = p.getViewport({ scale: 1 });
  const scale = Math.min(
    width / v.width,
    Math.sqrt((native ? 4000000 : 8000000) / (v.height * v.width)),
  );
  const viewport = p.getViewport({ scale });
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  await p.render({ canvasContext: canvas.getContext("2d"), viewport }).promise;
  return canvas;
}
async function extractPage(doc, i) {
  const items = (await (await doc.getPage(i + 1)).getTextContent()).items;
  let text = "";
  for (const item of items) {
    if (!item.str) continue;
    text += item.str + (item.hasEOL ? "\n" : " ");
  }
  return text
    .replace(/[ \t]+/g, " ")
    .replace(/(\w)-\n(?=[a-z])/g, "$1")
    .replace(/([^.!?\n])\n(?=\S)/g, "$1 ")
    .trim();
}
async function outline(doc) {
  const out = [];
  async function visit(nodes) {
    for (const n of nodes || []) {
      try {
        const dest =
          typeof n.dest === "string"
            ? await doc.getDestination(n.dest)
            : n.dest;
        if (dest)
          out.push({
            name: n.title,
            at:
              typeof dest[0] === "number"
                ? dest[0]
                : await doc.getPageIndex(dest[0]),
          });
      } catch {}
      await visit(n.items);
    }
  }
  await visit(await doc.getOutline());
  return out;
}
function epubText(buffer) {
  const dec = new TextDecoder();
  let size = 0;
  const zip = fflate.unzipSync(new Uint8Array(buffer), {
    filter: (item) => {
      if (!/\.(xml|opf|html?|xhtml?)$/i.test(item.name)) return false;
      size += item.originalSize;
      if (size > 80000000)
        throw Error("This EPUB contains too much uncompressed text.");
      return true;
    },
  });
  function xml(path) {
    if (!zip[path]) throw Error("Missing EPUB section. Use a DRM-free EPUB.");
    return new DOMParser().parseFromString(
      dec.decode(zip[path]).replaceAll("&nbsp;", " "),
      "application/xml",
    );
  }
  const root = xml("META-INF/container.xml")
    .querySelector("rootfile")
    ?.getAttribute("full-path");
  const pkg = xml(root),
    paths = new Map();
  for (const item of pkg.querySelectorAll("manifest item"))
    paths.set(item.id, item.getAttribute("href"));
  let text = "",
    toc = [];
  for (const ref of pkg.querySelectorAll("spine itemref")) {
    const href = paths.get(ref.getAttribute("idref"));
    if (!href) continue;
    const path = decodeURIComponent(
      new URL(href, "https://epub.invalid/" + root).pathname.slice(1),
    );
    if (!zip[path]) continue;
    const section = xml(path);
    section.querySelectorAll("script,style,svg").forEach((n) => n.remove());
    const body = section.querySelector("body");
    if (!body) continue;
    body
      .querySelectorAll("p,div,h1,h2,h3,h4,br,li,blockquote")
      .forEach((n) => n.after("\n"));
    const part = body.textContent
      .replace(/[ \t]+/g, " ")
      .replace(/\s*\n\s*/g, "\n\n")
      .trim();
    if (!part) continue;
    const name =
      body.querySelector("h1,h2,h3")?.textContent.trim() ||
      section.querySelector("title")?.textContent.trim() ||
      "Section " + (toc.length + 1);
    toc.push({ name, at: text.length });
    text += part + "\n\n";
  }
  if (!text) throw Error("No readable text in this EPUB.");
  return {
    text,
    toc,
    title: pkg.getElementsByTagNameNS("*", "title")[0]?.textContent,
    author: pkg.getElementsByTagNameNS("*", "creator")[0]?.textContent,
  };
}
function plainText(text) {
  const toc = [];
  text = text
    .replace(/\r/g, "")
    .replace(/^#{1,4}\s+(.+)$/gm, "# $1")
    .trim();
  if (!text) throw Error("This document has no readable text.");
  for (const m of text.matchAll(
    /^(?:# |chapter\s+|part\s+|prologue|epilogue).*$/gim,
  ))
    toc.push({ name: m[0].replace(/^# /, ""), at: m.index });
  return { text: text.replace(/^# /gm, "  "), toc };
}
async function fileDigest(file) {
  const hash = async (data) =>
    new Uint8Array(await crypto.subtle.digest("SHA-256", data));
  const size = 4 * 1024 * 1024;
  let bytes;
  if (file.size <= size) bytes = await hash(await file.arrayBuffer());
  else {
    const hashes = new Uint8Array(32 * Math.ceil(file.size / size));
    for (let offset = 0; offset < file.size; offset += size)
      hashes.set(
        await hash(await file.slice(offset, offset + size).arrayBuffer()),
        (32 * offset) / size,
      );
    bytes = await hash(hashes);
  }
  return Array.from(bytes, (v) => v.toString(16).padStart(2, "0")).join("");
}
async function importBooks(files) {
  const destination = prefs.room === "*" ? "" : prefs.room;
  const known = await listBooks();
  panel.close();
  for (const file of files) {
    try {
      const kind = file.name.split(".").pop().toLowerCase();
      if (!["pdf", "txt", "epub", "md"].includes(kind))
        throw Error("Choose a PDF, EPUB, TXT or Markdown file.");
      const b = newBook(file.name.replace(/\.[^.]+$/, ""), kind);
      b.room = destination;
      notify("Adding " + file.name + "…");
      if (crypto.subtle) {
        b.digest = await fileDigest(file);
        for (const old of known) {
          if (old.digest || old.kind !== kind) continue;
          const copy = await getFile(old.id);
          if (copy?.size === file.size) old.digest = await fileDigest(copy);
        }
        if (
          known.some((book) => book.digest === b.digest) &&
          !confirm("This file is already on your shelf. Add a copy?")
        )
          continue;
      }
      if (kind === "pdf") {
        const doc = await pdfDocument(file);
        try {
          b.cover = (await pdfCanvas(doc, 0, 440)).toDataURL("image/jpeg", 0.9);
          b.total = doc.numPages;
        } finally {
          await doc.destroy();
        }
      } else if (kind === "epub") {
        const info = epubText(await file.arrayBuffer());
        b.title = info.title || b.title;
        b.author = info.author || "";
      } else plainText(await file.text());
      await storeBook(b, file);
      known.push(b);
      notify("Added " + b.title);
    } catch (e) {
      alert(file.name + " — " + e.message);
    }
  }
  $("#query").value = "";
  await refresh();
}
