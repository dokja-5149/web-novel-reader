const cloth = [
  "#74353c",
  "#194950",
  "#294062",
  "#60405e",
  "#805025",
  "#285448",
  "#493b63",
  "#753932",
  "#234763",
  "#4a5131",
];
let spineBooks = [];
function spineTile(b, i) {
  const item = document.createElement("div");
  item.className = "item spineItem";
  const seed = Array.from(b.id).reduce(
    (n, ch) => (31 * n + ch.charCodeAt(0)) >>> 0,
    0,
  );
  item.style.setProperty("--cloth", cloth[seed % cloth.length]);
  item.style.setProperty("--rise", (seed % 6) * 2 + "%");
  const full = [b.title, b.author, b.room].filter(Boolean).join(" · ");
  item.innerHTML =
    '<button class="tile spine"><span class="finial" aria-hidden="true">' +
    ["✧", "❖", "✦", "◇"][seed % 4] +
    '</span><span class="spineTitle"></span><span class="binding" aria-hidden="true"></span></button><button class="spineInfo" aria-label="Book details">' +
    icon("more") +
    "</button>";
  const tile = item.querySelector(".tile");
  tile.title = full;
  tile.setAttribute("aria-label", full);
  tile.querySelector(".spineTitle").textContent = b.title;
  if (b.title.length > 14)
    tile.querySelector(".spineTitle").classList.add("long");
  bindTile(item, b);
  item.querySelector(".spineInfo").onclick = () => spineInfo(b);
  return item;
}
function spineInfo(b) {
  popup(
    "<h2>" +
      esc(b.title) +
      "</h2><p>" +
      esc(
        [
          b.author,
          b.room || "Unassigned",
          b.kind.toUpperCase(),
          b.percent + "%",
        ]
          .filter(Boolean)
          .join(" · "),
      ) +
      "</p><p>" +
      esc(b.description) +
      '</p><div class="row"><button id="readSpine" class="primary">Read</button><button id="editSpine">Edit book</button><button id="renameSpine">Rename</button></div>',
  );
  $("#readSpine").onclick = () => openBook(b);
  $("#editSpine").onclick = () => edit(b);
  $("#renameSpine").onclick = () => renameBook(b);
}
function shelfColumns() {
  if (["4", "6", "8", "10"].includes(prefs.density)) return +prefs.density;
  return Math.min(
    10,
    Math.max(3, Math.floor(($("#shelf").clientWidth - 24) / 47)),
  );
}
function renderSpines(books) {
  spineBooks = books;
  const shelf = $("#shelf"),
    cols = shelfColumns();
  shelf.className = "spineCase";
  shelf.dataset.cols = cols;
  shelf.style.setProperty("--cols", cols);
  const fragment = document.createDocumentFragment();
  let row;
  books.forEach((b, i) => {
    if (i % cols === 0) {
      row = document.createElement("div");
      row.className = "spineRow";
      fragment.append(row);
    }
    row.append(spineTile(b, i));
  });
  shelf.replaceChildren(fragment);
}
new ResizeObserver(() => {
  const shelf = $("#shelf");
  if (
    shelf.classList.contains("spineCase") &&
    +shelf.dataset.cols !== shelfColumns()
  )
    renderSpines(spineBooks);
}).observe($("#shelf"));
