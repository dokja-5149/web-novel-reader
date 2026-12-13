const stage = $("#stage");
let current = null,
  doc = null,
  sourceText = "",
  chapters = [],
  index = 0,
  columns = 2,
  pageW,
  pageH,
  starts = [],
  pdfText = "",
  ratio = 0.707,
  observer,
  revision = 0;
const scrolling = () => prefs.mode === "scroll";
const original = () => doc && !current.reflow;
const zoomed = () => original() && prefs.zoom > 1;
const total = () => (original() ? doc.numPages : starts.length);
const anchor = (i) =>
  original()
    ? i
    : doc
      ? Math.max(
          0,
          pdfOffsets.findLastIndex((v) => v <= starts[i]),
        )
      : (starts[i] ?? 0);
const locationIndex = (n) =>
  original()
    ? n
    : doc
      ? Math.max(
          0,
          starts.findLastIndex((v) => v <= pdfOffsets[n]),
        )
      : Math.max(
          0,
          starts.findLastIndex((v) => v <= n),
        );
const within = (n) => Math.max(0, Math.min(total() - 1, n));
const activeChapter = () => chapters.findLast((c) => c.at <= anchor(index));
const canvases = new Map();
function pdfImage(n, width) {
  const key = n + ":" + width;
  if (!canvases.has(key)) {
    if (canvases.size >= (native ? 5 : 8))
      canvases.delete(canvases.keys().next().value);
    const task = pdfCanvas(doc, n, width);
    task.then(
      (bitmap) => (task.bitmap = bitmap),
      () => {},
    );
    canvases.set(key, task);
    task.catch(() => {
      if (canvases.get(key) === task) canvases.delete(key);
    });
  }
  return canvases.get(key);
}
async function paint(page, n) {
  if (page.querySelector("canvas") || page.dataset.busy) return;
  page.dataset.busy = "1";
  try {
    const width = Math.min(
      3200,
      Math.ceil(pageW * Math.max(2, devicePixelRatio)),
    );
    const source = doc;
    const task = pdfImage(n, width);
    const bitmap = task.bitmap || (await task);
    if (source !== doc || page.dataset.offscreen) return;
    const canvas = document.createElement("canvas");
    blit(bitmap, canvas, margins(n));
    canvas.style.aspectRatio = bitmap.width + " / " + bitmap.height;
    canvas.setAttribute("aria-label", "PDF page " + (n + 1));
    page.append(canvas);
  } catch {
    page.textContent = "Could not render page " + (n + 1);
  } finally {
    delete page.dataset.busy;
  }
}
async function openBook(b) {
  panel.close();
  const token = ++revision;
  notify("Opening " + b.title + "…");
  const file = await getFile(b.id);
  if (token !== revision) return;
  if (!file) throw Error("File is missing from browser storage.");
  let data,
    loaded = null;
  if (b.kind === "pdf") {
    loaded = await pdfDocument(file);
    if (token !== revision) {
      loaded.destroy();
      return;
    }
    const view = (await loaded.getPage(1)).getViewport({ scale: 1 });
    ratio = Math.max(0.42, Math.min(2, view.width / view.height));
    data = { toc: await outline(loaded), text: "" };
    if (b.reflow) {
      const parts = [];
      let length = 0;
      const offsets = [];
      for (let i = 0; i < loaded.numPages; i++) {
        if (token !== revision) {
          loaded.destroy();
          return;
        }
        const part =
          ((await extractPage(loaded, i)) ||
            "No selectable text on this page. Choose Original PDF to see the image.") +
          "\n\n";
        offsets.push(length);
        parts.push(part);
        length += part.length;
      }
      data.text = parts.join("");
      if (token !== revision) {
        loaded.destroy();
        return;
      }
      pdfOffsets = offsets;
      pdfText = data.text;
    }
  } else
    data =
      b.kind === "epub"
        ? epubText(await file.arrayBuffer())
        : plainText(await file.text());
  if (token !== revision) {
    loaded?.destroy();
    return;
  }
  doc = loaded;
  current = b;
  session = null;
  lastTick = activity = Date.now();
  useBookSettings(b);
  sourceText = data.text;
  baseChapters = data.toc;
  rebuildChapters();
  current.last = Date.now();
  current.opened = current.last;
  if (!current.status || current.status === "Plan to Read")
    current.status = "Currently Reading";
  $("#name").textContent = b.title;
  document.title = b.title + " · Novelume";
  $("#home").hidden = true;
  $("#reader").hidden = false;
  document.body.classList.add("reading");
  $("#toast").hidden = true;
  window.scrollTo(0, 0);
  applyComfort();
  await Promise.allSettled([
    document.fonts.load("18px Reader"),
    document.fonts.load("18px Clear"),
  ]);
  if (token !== revision) return;
  await layout(current.position);
  if (token === revision) {
    reveal(stage, 0, 7, 280);
    reveal($("#reader .bar"), 0, -8, 200);
    reveal($("#dock"), 0, 10, 230, 35);
  }
  if (prefs.delay) chromeVisible(true);
}
async function leave() {
  if (current) saveMeta(current);
  clearTimeout(resizeTimer);
  stopVoice();
  matches = [];
  searchTerm = "";
  setSelectionMode(false);
  foundRange = spokenRange = null;
  CSS.highlights?.clear();
  endFocus();
  revision++;
  panel.close();
  if (folding) finishFold();
  observer?.disconnect();
  canvases.clear();
  stage.replaceChildren();
  doc?.destroy();
  pdfOffsets = [];
  doc = null;
  releaseSettings();
  current = null;
  sourceText = "";
  pdfText = "";
  pointer = null;
  document.title = "Novelume · Personal reader";
  $("#reader").hidden = true;
  $("#home").hidden = false;
  document.body.classList.remove("reading");
  applyComfort();
  await refresh();
}
function measure() {
  const w = Math.max(50, stage.clientWidth - 14),
    h = Math.max(100, stage.clientHeight - 12),
    r = original() ? ratio : 0.725;
  columns =
    scrolling() ||
    zoomed() ||
    prefs.singlePage ||
    prefs.layout === "Single" ||
    (prefs.layout !== "Double" &&
      (native ? innerHeight >= innerWidth : w < 740 || w < 1.42 * r * h))
      ? 1
      : 2;
  pageW = Math.floor(
    scrolling()
      ? Math.min(w, original() ? 910 : 780)
      : Math.min(w / columns, h * r),
  );
  pageH = Math.floor(pageW / r);
  if (zoomed()) {
    pageW = Math.round(pageW * prefs.zoom);
    pageH = Math.round(pageH * prefs.zoom);
  }
  stage.style.setProperty("--pw", pageW + "px");
  stage.style.setProperty("--ph", pageH + "px");
}
function paperBase(n, side) {
  const el = document.createElement("div");
  el.className = "paper " + (columns === 1 ? "solo" : side ? "right" : "left");
  el.dataset.n = n;
  return el;
}
function textBlock(el, n) {
  const body = document.createElement("article");
  const head = document.createElement("small"),
    foot = document.createElement("small");
  head.textContent =
    chapters.findLast((c) => c.at <= anchor(n))?.name || current.title;
  foot.textContent = String(n + 1);
  el.append(head, body, foot);
  return body;
}
function pageNode(n, side) {
  const el = paperBase(n, side);
  if (n >= total()) return el;
  if (original()) {
    el.classList.add("facsimile");
    if (!scrolling()) el.ready = paint(el, n);
  } else
    fillText(
      textBlock(el, n),
      sourceText.slice(starts[n], starts[n + 1]).trimEnd(),
    );
  return el;
}
function limitTooSmall(box) {
  if (box.clientHeight >= parseFloat(getComputedStyle(box).lineHeight))
    return false;
  notify("More room needed. Try single page or a smaller type size.");
  return true;
}
// Fit actual browser line boxes, retaining character offsets across text settings.
function paginate() {
  const probe = paperBase(0, 0);
  probe.classList.add("probe");
  const box = textBlock(probe, 0);
  stage.append(probe);
  if (limitTooSmall(box)) {
    probe.remove();
    starts = [
      current.textOffset ??
        (doc ? pdfOffsets[current.position] : current.position) ??
        0,
    ];
    return;
  }
  const breaks = doc ? pdfOffsets : chapters.map((c) => c.at);
  let boundaryIndex = 0;
  const offsets = [],
    limit = box.clientHeight;
  let pos = 0;
  const fit = (end) => {
    fillText(box, sourceText.slice(pos, end).trimEnd());
    return box.scrollHeight <= limit;
  };
  while (pos < sourceText.length) {
    offsets.push(pos);
    let lo = pos,
      hi = Math.min(pos + 1800, sourceText.length);
    while (hi < sourceText.length && fit(hi)) {
      lo = hi;
      hi = Math.min(hi + 1800, sourceText.length);
    }
    if (fit(hi)) lo = hi;
    else
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (fit(mid)) lo = mid;
        else hi = mid;
      }
    while (breaks[boundaryIndex] <= pos) boundaryIndex++;
    if (breaks[boundaryIndex] < lo) lo = breaks[boundaryIndex];
    if (lo < sourceText.length && !/\s/.test(sourceText[lo])) {
      const word = sourceText.slice(pos, lo).search(/\S+$/);
      if (word > 0) lo = pos + word;
    }
    if (lo <= pos) lo = pos + 1;
    if (lo < sourceText.length && /[\uDC00-\uDFFF]/.test(sourceText[lo]))
      lo += lo === pos + 1 ? 1 : -1;
    pos = lo;
    while (pos < sourceText.length && /\s/.test(sourceText[pos])) pos++;
  }
  probe.remove();
  starts = offsets.length ? offsets : [0];
}
async function layout(at = current?.position || 0) {
  if (!current) return;
  if (folding) finishFold();
  pointer = null;
  observer?.disconnect();
  stage.onscroll = null;
  stage.replaceChildren();
  stage.className = scrolling() ? "continuous" : zoomed() ? "magnified" : "";
  measure();
  if (!original()) {
    paginate();
    for (const hit of matches) hit.page = pageFor(hit.start);
  }
  index = within(locationIndex(at));
  if (
    doc &&
    !original() &&
    current.textOffset != null &&
    pdfOffsets[at] <= current.textOffset &&
    (pdfOffsets[at + 1] ?? Infinity) > current.textOffset
  )
    index = within(starts.findLastIndex((v) => v <= current.textOffset));
  if (columns === 2) index -= index % 2;
  $("#bookMode").classList.toggle("active", !scrolling());
  $("#scrollMode").classList.toggle("active", scrolling());
  $("#guide").hidden = !(scrolling() && prefs.guide);
  if (scrolling()) drawScroll();
  else drawSpread();
  autoScroll();
}
function drawSpread() {
  const frame = document.createElement("div");
  frame.id = "spread";
  frame.style.width = pageW * columns + "px";
  for (let i = 0; i < columns; i++) frame.append(pageNode(index + i, i));
  stage.replaceChildren(frame);
  stage.scrollTo(0, 0);
  attachGesture(frame);
  settleSpread();
}
function settleSpread() {
  updateDock();
  if (original() && !zoomed()) {
    const width = Math.min(
      3200,
      Math.ceil(pageW * Math.max(2, devicePixelRatio)),
    );
    for (const n of [
      index + columns,
      ...(columns === 2 ? [index + columns + 1] : []),
      index - 1,
      ...(columns === 2 ? [index - 2] : []),
    ])
      if (n >= 0 && n < total()) pdfImage(n, width).catch(() => {});
  }
}
let scrollSave;
function drawScroll() {
  const stack = document.createElement("div");
  stack.className = "stack";
  if (original())
    observer = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) {
          if (isIntersecting) {
            delete target.dataset.offscreen;
            paint(target, +target.dataset.n);
          } else {
            target.dataset.offscreen = "1";
            target.querySelector("canvas")?.remove();
          }
        }
      },
      { root: stage, rootMargin: "120% 0px" },
    );
  for (let n = 0; n < total(); n++) {
    const el = pageNode(n, 0);
    stack.append(el);
    if (original()) observer.observe(el);
  }
  stage.append(stack);
  stage.scrollTop = (index + (current.scrollOffset || 0)) * (pageH + 12);
  stage.onscroll = () => {
    const bottom =
      stage.scrollTop + stage.clientHeight >= stage.scrollHeight - 2;
    const next = bottom
      ? total() - 1
      : within(
          Math.floor(
            (stage.scrollTop +
              Math.min(stage.clientHeight * 0.4, pageH * 0.5)) /
              (pageH + 12),
          ),
        );
    current.scrollOffset = stage.scrollTop / (pageH + 12) - next;
    if (next === index) rememberChapter();
    clearTimeout(scrollSave);
    const target = current;
    scrollSave = setTimeout(() => {
      if (target === current) saveMeta(target);
    }, 300);
    if (next !== index) {
      index = next;
      updateDock();
    }
  };
  updateDock();
}
function rememberChapter() {
  const chapter = activeChapter();
  if (!chapter) return;
  const places = (current.chapterPlaces ??= {});
  places[chapter.at] = {
    at: anchor(index),
    offset: original() ? null : starts[index],
    scroll: scrolling() ? current.scrollOffset || 0 : 0,
    reflow: !!current.reflow,
  };
}
function chapterTarget(chapter, at, end) {
  const saved = current.chapterPlaces?.[chapter.at];
  if (!Number.isInteger(saved?.at) || saved.at < chapter.at || saved.at >= end)
    return { page: locationIndex(at), scroll: 0 };
  const page =
    !original() &&
    Number.isInteger(saved.offset) &&
    saved.offset >= 0 &&
    saved.offset < sourceText.length
      ? pageFor(saved.offset)
      : locationIndex(saved.at);
  const scroll =
    saved.reflow === !!current.reflow &&
    Number.isFinite(saved.scroll) &&
    Math.abs(saved.scroll) <= 1
      ? saved.scroll
      : 0;
  return { page: within(page), scroll };
}
function updateDock() {
  paintRanges();
  const end = Math.min(total(), index + columns),
    at = anchor(index);
  current.position = at;
  rememberChapter();
  if (!original()) current.textOffset = starts[index];
  const chapter = activeChapter();
  $("#name").replaceChildren();
  for (const text of [
    current.title,
    chapter && chapter.name !== current.title ? " · " + chapter.name : "",
  ]) {
    const span = document.createElement("span");
    span.textContent = text;
    $("#name").append(span);
  }
  current.percent = Math.round((end / total()) * 100);

  const progress = $("#progress");
  progress.max = total();
  progress.value = index + 1;
  $("#jump").textContent =
    "Page " +
    (index + 1) +
    (end > index + 1 ? "–" + end : "") +
    " of " +
    total() +
    "  ·  " +
    current.percent +
    "%";
  if (prefs.numberStyle === "Percent")
    $("#jump").textContent = current.percent + "%";
  if (prefs.numberStyle === "Pages left")
    $("#jump").textContent = total() - end + " pages left";
  $("#prev").disabled = !index && !scrolling();
  $("#next").disabled = end === total() && !scrolling();
  $("#mark").classList.toggle(
    "active",
    current.marks.includes(current.position),
  );
  saveMeta(current).catch(() => notify("Unable to save reading progress."));
}
function go(n, scroll = 0) {
  if (folding) finishFold();
  index = within(n);
  if (columns === 2) index -= index % 2;
  current.scrollOffset = scrolling() ? scroll : 0;
  if (scrolling()) {
    stage.scrollTop = (index + current.scrollOffset) * (pageH + 12);
    updateDock();
  } else drawSpread();
}
let pdfOffsets = [];
const jumpTo = (at) => go(locationIndex(at));
function bookmark() {
  const at = current.position,
    p = current.marks.indexOf(at);
  if (p >= 0) current.marks.splice(p, 1);
  else current.marks.push(at);
  notify(p >= 0 ? "Bookmark removed" : "Page bookmarked");
  tween(
    $("#mark svg"),
    [
      { scale: 1 },
      { scale: 1.24, rotate: "-10deg" },
      { scale: 1, rotate: "0deg" },
    ],
    320,
  );
  updateDock();
}
function contents(showMarks = false) {
  popup(
    `<h2>Chapters</h2>
    <div id="bookTools"></div>
    ${readingTime()}
    <div class="tocSwitch">
      <button id="showChapters" aria-controls="sections">${icon("list")} Chapters</button>
      <button id="showMarks" aria-controls="marks">${icon("mark")} Bookmarks</button>
    </div>
    <div id="chapterList"><div class="tocAction"><small>${chapters.length <= 1 ? "Page " + (index + 1) + " of " + total() : chapters.length + " chapters"}</small><button id="chapterEdit">${icon("plus")} Chapter here</button></div><div id="sections"></div></div>
    <div id="bookmarkList"><div class="tocAction"><small>${current.marks.length} saved</small><button id="nameMark">${icon("pen")} Name bookmark</button></div><div id="marks"></div></div>`,
    "drawer contentsDrawer",
  );
  const selectList = (marks) => {
    $("#chapterList").hidden = marks;
    $("#bookmarkList").hidden = !marks;
    $("#showChapters").setAttribute("aria-pressed", String(!marks));
    $("#showMarks").setAttribute("aria-pressed", String(marks));
  };
  function changeTab(marks) {
    if ($("#chapterList").hidden === marks) return;
    selectList(marks);
    reveal(
      $(marks ? "#bookmarkList" : "#chapterList"),
      marks ? 10 : -10,
      0,
      185,
    );
  }
  $("#showChapters").onclick = () => changeTab(false);
  $("#showMarks").onclick = () => changeTab(true);
  selectList(showMarks === true);
  chapterTools();
  const active = activeChapter();
  function row(
    host,
    label,
    at,
    number,
    isCurrent = false,
    target = { page: locationIndex(at), scroll: 0 },
  ) {
    const btn = document.createElement("button");
    btn.className = "tocEntry";
    if (isCurrent) btn.setAttribute("aria-current", "location");
    btn.innerHTML =
      '<span class="tocNumber">' +
      (number || icon("mark")) +
      "</span><span>" +
      esc(label) +
      "</span><small>p. " +
      ((isCurrent ? index : target.page) + 1) +
      "</small>";
    btn.onclick = () => {
      panel.close();
      if (!isCurrent) go(target.page, target.scroll);
    };
    $(host).append(btn);
  }
  if (!chapters.length) row("#sections", current.title, 0, 1, true);
  chapters.forEach((c, i) => {
    // Markdown markers become spaces that pagination skips between pages.
    let at = c.at;
    if (!doc) while (at < sourceText.length && /\s/.test(sourceText[at])) at++;
    row(
      "#sections",
      c.name,
      at,
      i + 1,
      c === active || chapters.length === 1,
      chapterTarget(c, at, chapters[i + 1]?.at ?? Infinity),
    );
  });
  for (const at of [...current.marks].sort((a, b) => a - b))
    row(
      "#marks",
      current.labels?.[at] ||
        chapters.findLast((c) => c.at <= at)?.name ||
        "Bookmark",
      at,
    );
  if (!current.marks.length)
    $("#marks").innerHTML =
      "<p>Tap the bookmark icon while reading to save your place.</p>";
}
function jumpMenu() {
  popup(
    '<h2>Go to page</h2><form><input aria-label="Page number" type="number" required min="1" max="' +
      total() +
      '" value="' +
      (index + 1) +
      '"><button class="primary">Go to page</button></form>',
  );
  $("#inside form").onsubmit = (e) => {
    e.preventDefault();
    panel.close();
    go(+$("#inside input").value - 1);
  };
}
