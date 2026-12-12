const kinds = [
  "Thought",
  "Theory",
  "Prediction",
  "Summary",
  "Event",
  "Moment",
  "Relationship",
  "Character",
  "Quote",
  "Highlight",
  "Custom",
];
function notebook(category = "") {
  popup(
    "<h2>Novel journal</h2><p>" +
      esc(current.title) +
      '</p><div class="row"><button id="newEntry">Write entry</button><button id="characters">Characters</button><button id="exportNotes">Export</button></div><label>Find entries<input type="search" id="findNote"></label><div id="entries"></div>',
    "drawer",
  );
  const entries = current.entries || [];
  $("#newEntry").onclick = () => entryForm({ kind: category || "Thought" });
  $("#characters").textContent = category ? "All entries" : "Characters";
  $("#characters").onclick = () => notebook(category ? "" : "Character");
  $("#exportNotes").onclick = () =>
    download(
      new Blob([JSON.stringify(entries, null, 2)], {
        type: "application/json",
      }),
      "Journal.json",
    );
  const draw = () => {
    const q = $("#findNote").value.toLowerCase();
    $("#entries").replaceChildren();
    for (const item of entries) {
      if (
        (category && item.kind !== category) ||
        !Object.values(item).join(" ").toLowerCase().includes(q)
      )
        continue;
      const card = document.createElement("section");
      card.className = "note";
      card.innerHTML =
        "<small>" +
        esc(item.kind) +
        " · " +
        esc(item.chapter) +
        " · " +
        new Date(item.updated).toLocaleDateString() +
        "</small><p>" +
        esc(item.passage) +
        "</p><b>" +
        esc(item.body) +
        "</b><small>" +
        esc(item.tags) +
        '</small><div class="row"><button>Go to page</button><button>Edit</button></div>';
      const [goBtn, editBtn] = card.querySelectorAll("button");
      goBtn.onclick = () => {
        panel.close();
        if (!original() && Number.isInteger(item.start))
          go(pageFor(item.start));
        else jumpTo(item.at);
      };
      editBtn.onclick = () => entryForm(item);
      $("#entries").append(card);
    }
    if (!$("#entries").children.length)
      $("#entries").textContent = "No entries here yet.";
  };
  $("#findNote").oninput = draw;
  draw();
}
function entryForm(item) {
  const entries = (current.entries ??= []);
  const old = entries.indexOf(item);
  popup(
    "<h2>" +
      esc(item.kind) +
      '</h2><form id="record"><label>Category<select name="kind">' +
      kinds
        .map(
          (k) =>
            "<option " +
            (item.kind === k ? "selected" : "") +
            ">" +
            k +
            "</option>",
        )
        .join("") +
      "</select></label><p>" +
      esc(item.passage) +
      "</p>" +
      (item.passage
        ? '<label>Colour<select name="color">' +
          ["Amber", "Rose", "Mint", "Blue"]
            .map(
              (c) =>
                "<option " +
                (item.color === c ? "selected" : "") +
                ">" +
                c +
                "</option>",
            )
            .join("") +
          "</select></label>"
        : "") +
      '<label>Chapter<input name="chapter" value="' +
      esc(item.chapter ?? activeChapter()?.name) +
      '"></label><label>Tags<input name="tags" value="' +
      esc(item.tags) +
      '"></label>' +
      '<label>Notes<textarea name="body" ' +
      (item.passage ? "" : "required") +
      ">" +
      esc(item.body) +
      "</textarea></label><details " +
      (item.kind === "Character" ? "open" : "") +
      "><summary>Character glossary</summary>" +
      ["Name", "Aliases", "Relationships", "Events"]
        .map(
          (key) =>
            "<label>" +
            key +
            '<input name="' +
            key +
            '" value="' +
            esc(item[key]) +
            '"></label>',
        )
        .join("") +
      "</details>" +
      '<div class="row"><button class="primary">Save entry</button>' +
      (old >= 0
        ? '<button type="button" id="removeEntry">Delete</button>'
        : "") +
      "</div></form>",
  );
  const done = async () => {
    await saveMeta(current);
    paintRanges();
    notebook();
  };
  if (old >= 0)
    $("#removeEntry").onclick = () => {
      if (confirm("Delete entry?")) {
        entries.splice(old, 1);
        done();
      }
    };
  $("#record").onsubmit = (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    Object.assign(
      item,
      { at: current.position, created: Date.now() },
      { ...item, ...data, updated: Date.now() },
    );
    if (old < 0) entries.unshift(item);
    done();
  };
}
function chapterTools() {
  if (native || window.speechSynthesis) {
    $("#sections").insertAdjacentHTML(
      "beforebegin",
      '<button id="narrate">Read aloud</button>',
    );
    $("#narrate").onclick = narration;
  }
  $("#sections").insertAdjacentHTML(
    "beforebegin",
    readingTime() + '<button id="searchBook">Find in book</button>',
  );
  $("#searchBook").onclick = searchBook;
  if (!original()) {
    $("#sections").insertAdjacentHTML(
      "beforebegin",
      '<button id="annotate">Select text</button>',
    );
    $("#annotate").onclick = () => setSelectionMode(true);
  }
  $("#sections").insertAdjacentHTML(
    "beforebegin",
    '<div class="row"><button id="journal">Journal</button><button id="chapterEdit">Chapter here</button><button id="nameMark">Name bookmark</button></div>',
  );
  $("#journal").onclick = () => notebook();
  $("#nameMark").onclick = () => {
    const at = current.position,
      labels = (current.labels ??= {});
    const name = prompt(
      "Bookmark name and description",
      labels[at] || activeChapter()?.name || "",
    );
    if (name === null) return;
    labels[at] = name;
    if (!current.marks.includes(at)) current.marks.push(at);
    updateDock();
    contents();
  };
  $("#chapterEdit").onclick = () => {
    const at = current.position,
      list = (current.customChapters ??= []);
    const name = prompt(
      "Chapter title · clear to remove custom heading",
      chapters.find((c) => c.at === at)?.name || "",
    );
    if (name === null) return;
    current.customChapters = list.filter((c) => c.at !== at);
    if (name.trim()) current.customChapters.push({ at, name });
    rebuildChapters();
    layout();
    contents();
  };
}
let baseChapters = [];
function rebuildChapters() {
  const custom = (current.customChapters || []).filter(
    (c) => Number.isInteger(c.at) && typeof c.name === "string",
  );
  chapters = [
    ...baseChapters.filter((c) => !custom.some((x) => x.at === c.at)),
    ...custom,
  ].sort((a, b) => a.at - b.at);
}
function pageFor(offset) {
  return Math.max(
    0,
    starts.findLastIndex((s) => s <= offset),
  );
}
let foundRange, spokenRange;
function paintRanges() {
  if (!CSS.highlights) return;
  CSS.highlights.clear();
  if (!current || original()) return;
  const groups = {
    Amber: [],
    Rose: [],
    Mint: [],
    Blue: [],
    Search: [],
    Spoken: [],
  };
  const items = (current.entries || []).filter((x) =>
    Number.isInteger(x.start),
  );
  if (foundRange) items.push(foundRange);
  if (spokenRange) items.push(spokenRange);
  if (!items.length) return;
  for (const article of all("#stage article")) {
    const from = starts[+article.parentElement.dataset.n],
      to = from + article.textContent.length;
    for (const { start, end, color } of items) {
      if (
        start >= to ||
        end <= from ||
        !Number.isInteger(end) ||
        !Array.isArray(groups[color])
      )
        continue;
      const range = new Range(),
        walker = document.createTreeWalker(article, NodeFilter.SHOW_TEXT);
      let pos = from,
        node,
        started = false;
      while ((node = walker.nextNode())) {
        if (!started && start < pos + node.length) {
          range.setStart(node, Math.max(0, start - pos));
          started = true;
        }
        if (end <= pos + node.length || pos + node.length === to) {
          range.setEnd(node, Math.min(node.length, end - pos));
          break;
        }
        pos += node.length;
      }
      if (started) groups[color].push(range);
    }
  }
  for (const [color, ranges] of Object.entries(groups))
    if (ranges.length) CSS.highlights.set(color, new Highlight(...ranges));
}
function setSelectionMode(enabled) {
  selecting = enabled;
  nativeControls();
  document.body.classList.toggle("annotate", enabled);
  $("#selectionTools").hidden = !enabled;
  getSelection().removeAllRanges();
  if (enabled) {
    panel.close();
    chromeVisible(true);
    notify("Select a passage, then choose Highlight or Define.");
  }
  autoScroll();
}
function selectedText() {
  const sel = getSelection();
  if (!sel.rangeCount || sel.isCollapsed) return;
  const range = sel.getRangeAt(0);
  const article = range.startContainer.parentElement.closest("article");
  if (!article?.contains(range.endContainer)) return;
  const prefix = document.createRange();
  prefix.selectNodeContents(article);
  prefix.setEnd(range.startContainer, range.startOffset);
  const start =
    starts[+article.parentElement.dataset.n] + prefix.toString().length;
  return {
    start,
    end: start + sel.toString().length,
    passage: sel.toString(),
    at: anchor(+article.parentElement.dataset.n),
  };
}
$("#annotateDone").onclick = () => setSelectionMode(false);
$("#highlight").onclick = () => {
  const selection = selectedText();
  if (!selection) return notify("Select text within one page first.");
  setSelectionMode(false);
  entryForm({ ...selection, kind: "Highlight" });
};
const glossary = {
  prologue: "An introduction before the main story.",
  epilogue: "A closing section after the main story.",
  protagonist: "The central character of a story.",
  antagonist: "A character or force opposing the protagonist.",
  foreshadowing: "An early hint of events to come.",
  lore: "Stories and knowledge passed down over time.",
  realm: "A kingdom or domain.",
  dusk: "The darker part of evening twilight.",
  dawn: "The first light of day.",
  abyss: "A very deep or seemingly bottomless space.",
};
$("#define").onclick = () => {
  const word = selectedText()?.passage.trim().toLowerCase();
  if (!word || word.length > 64) return notify("Select one word first.");
  popup("<h2>" + esc(word) + '</h2><p id="definition"></p>');
  const out = $("#definition");
  out.textContent =
    glossary[word] && Object.hasOwn(glossary, word)
      ? glossary[word]
      : "No local definition. Online lookup sends this word to dictionaryapi.dev and needs internet.";
  if (!Object.hasOwn(glossary, word)) {
    out.insertAdjacentHTML(
      "afterend",
      '<button id="online">Look up online</button>',
    );
    $("#online").onclick = async () => {
      try {
        const res = await fetch(
          "https://api.dictionaryapi.dev/api/v2/entries/en/" +
            encodeURIComponent(word),
        );
        out.textContent =
          (await res.json())[0]?.meanings[0].definitions[0].definition ||
          "No definition found.";
      } catch {
        out.textContent = "Dictionary unavailable. Check your connection.";
      }
    };
  }
};
let matches = [],
  matchIndex = 0,
  searchTerm = "";
function searchBook() {
  popup(
    '<h2>Find in book</h2><form id="lookup"><input aria-label="Search text" required value="' +
      esc(searchTerm) +
      '"><button>Search</button></form><div class="row"><button id="earlier">Previous</button><button id="later">Next</button></div><p id="resultsCount"></p><div id="results"></div>',
    "drawer",
  );
  const count = $("#resultsCount"),
    results = $("#results");
  function visit(i) {
    if (!matches.length) return;
    matchIndex = (i + matches.length) % matches.length;
    const hit = matches[matchIndex];
    foundRange = hit;
    panel.close();
    go(hit.page);
    paintRanges();
    notify(matchIndex + 1 + " of " + matches.length + " · " + hit.snippet);
  }
  $("#earlier").onclick = () => visit(matchIndex - 1);
  $("#later").onclick = () => visit(matchIndex + 1);
  function show() {
    results.replaceChildren();
    count.textContent =
      matches.length +
      " matches" +
      (matches.length > 150 ? " · first 150 shown" : "");
    matches.slice(0, 150).forEach((m, i) => {
      const btn = document.createElement("button");
      btn.textContent = "Page " + (m.page + 1) + " · " + m.snippet;
      btn.onclick = () => visit(i);
      results.append(btn);
    });
  }
  if (matches.length) show();
  let ticket = 0;
  $("#lookup").onsubmit = async (e) => {
    e.preventDefault();
    const term = $("#lookup input").value.trim();
    if (!term) return;
    searchTerm = term;
    const seq = ++ticket;
    const regex = new RegExp(
      term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
      "giu",
    );
    matches = [];
    matchIndex = -1;
    results.replaceChildren();
    let readable = false;
    const fixed = original(),
      pages = fixed ? total() : 1;
    for (let i = 0; i < pages; i++) {
      count.textContent = "Searching " + (i + 1) + " / " + pages;
      const text = fixed ? await extractPage(doc, i) : sourceText;
      if (!panel.open || !count.isConnected || seq !== ticket) return;
      readable ||= !!text.trim();
      for (const m of text.matchAll(regex)) {
        matches.push({
          start: m.index,
          end: m.index + m[0].length,
          color: "Search",
          page: fixed ? i : pageFor(m.index),
          snippet: text.slice(
            Math.max(0, m.index - 28),
            m.index + term.length + 38,
          ),
        });
        if (matches.length >= 10000) break;
      }
      if (matches.length >= 10000) break;
    }
    show();
    if (!readable) count.textContent = "No selectable text. Scans require OCR.";
    else if (fixed) count.textContent += " · Text view enables highlighting";
  };
}
function readingTime() {
  const next = chapters.find((c) => c.at > anchor(index));
  const minutes = (text) =>
    Math.max(1, Math.ceil(text.trim().split(/\s+/).length / 220));
  const from = starts[index],
    end = next ? (doc ? pdfOffsets[next.at] : next.at) : sourceText.length;
  return original()
    ? ""
    : "<p>About " +
        minutes(sourceText.slice(from, end)) +
        " min in chapter · " +
        minutes(sourceText.slice(from)) +
        " min left at 220 words/min</p>";
}
