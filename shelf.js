const layouts = [
  "Classic Grid",
  "Realistic Bookshelf",
  "Compact List",
  "Spine Shelf",
];
function libraryViews() {
  return (
    '<h4>Library view</h4><div class="row">' +
    layouts
      .map(
        (label, i) =>
          '<button data-view="' +
          i +
          '" class="' +
          (prefs.view === i ? "active" : "") +
          '">' +
          label +
          "</button>",
      )
      .join("") +
    "</div>"
  );
}
function bindViews() {
  for (const el of all("[data-view]"))
    el.onclick = () => {
      prefs.view = +el.dataset.view;
      savePrefs();
      renderShelf();
      panel.close();
    };
}
const statuses = [
  "Plan to Read",
  "Currently Reading",
  "Completed",
  "On Hold",
  "Dropped",
];
const details = [
  "collection",
  "folder",
  "series",
  "genre",
  "category",
  "tags",
  "description",
  "constellation",
  "star",
];
function metadataForm(b) {
  return (
    '<details><summary>Organize & describe</summary><label>Status<select name="status">' +
    statuses
      .map(
        (s) =>
          "<option " +
          (s === b.status ? "selected" : "") +
          ">" +
          s +
          "</option>",
      )
      .join("") +
    "</select></label>" +
    ["favorite", "pinned"]
      .map(
        (k) =>
          '<label class="choice">' +
          k +
          '<input type="checkbox" name="' +
          k +
          '" ' +
          (b[k] ? "checked" : "") +
          "></label>",
      )
      .join("") +
    details
      .map(
        (k) =>
          "<label>" +
          k[0].toUpperCase() +
          k.slice(1) +
          (k === "star" ? " symbol" : "") +
          '<input name="' +
          k +
          '" value="' +
          esc(b[k]) +
          '"></label>',
      )
      .join("") +
    "</details>"
  );
}
function readMetadata(data, b) {
  b.status = data.get("status");
  if (b.status === "Completed") b.completed ||= Date.now();
  else delete b.completed;
  for (const k of ["favorite", "pinned"]) b[k] = data.has(k);
  for (const k of details) b[k] = data.get(k).trim();
}
function filterBooks(search) {
  const list = activeBooks().filter((b) =>
    [b.title, b.author, b.kind, b.status, b.room, ...details.map((k) => b[k])]
      .join(" ")
      .toLowerCase()
      .includes(search),
  );
  const visible = list.filter((b) => {
    if (prefs.facet && !facets(b).includes(prefs.facet)) return false;
    switch (prefs.group) {
      case "Continue Reading":
        return (
          b.status === "Currently Reading" ||
          (!b.status && b.percent > 0 && b.percent < 100)
        );
      case "Favourites":
        return b.favorite;
      case "Recently added":
      case "All books":
        return true;
      case "Recently opened":
        return !!b.opened;
      default:
        return (b.status || statuses[0]) === prefs.group;
    }
  });
  const by =
    prefs.group === "Recently added"
      ? "Added"
      : prefs.group === "Recently opened"
        ? "Opened"
        : ordering;
  return visible.sort(
    (a, b) =>
      Number(!!b.pinned) - Number(!!a.pinned) ||
      {
        Recent: b.last - a.last,
        Added: (b.added || b.last) - (a.added || a.last),
        Opened: (b.opened || 0) - (a.opened || 0),
        Progress: b.percent - a.percent,
        Title: a.title.localeCompare(b.title),
        Author: a.author.localeCompare(b.author),
        Status: (a.status || statuses[0]).localeCompare(
          b.status || statuses[0],
        ),
      }[by],
  );
}
function facets(book) {
  return ["collection", "folder", "series", "category", "genre"]
    .filter((k) => book[k])
    .map((k) => k + " · " + book[k]);
}
function groups() {
  return (
    field("group", "Show", [
      "All books",
      "Continue Reading",
      "Favourites",
      "Recently added",
      "Recently opened",
      ...statuses,
    ]) +
    field("facet", "Organized by", [
      "",
      ...new Set(activeBooks().flatMap(facets).sort()),
    ]) +
    '<button id="bulk">Manage collections</button>'
  );
}
function bulk() {
  const scope = filterBooks($("#query").value.trim().toLowerCase());
  popup(
    '<h2>Move to collection</h2><label>Collection (empty removes)<input id="collection"></label><button id="move">Apply to selected</button>' +
      scope
        .map(
          (b, i) =>
            '<label class="choice">' +
            esc(b.title) +
            " · " +
            esc(b.collection) +
            '<input type="checkbox" data-book="' +
            i +
            '"></label>',
        )
        .join(""),
  );
  $("#move").onclick = async () => {
    const ids = all("[data-book]:checked").map(
      (el) => scope[el.dataset.book].id,
    );
    const collection = $("#collection").value.trim();
    await editSelected(ids, (b) => (b.collection = collection));
    panel.close();
    await refresh();
  };
}
layouts.forEach((label, i) => $("#shelfView").add(new Option(label, i)));
for (const density of ["Auto", "4", "6", "8", "10"])
  $("#density").add(
    new Option(
      density === "Auto" ? "Auto width" : density + " per row",
      density,
    ),
  );
$("#shelfView").onchange = (e) => {
  prefs.view = +e.target.value;
  savePrefs();
  renderShelf();
};
$("#density").onchange = (e) => {
  prefs.density = e.target.value;
  savePrefs();
  renderShelf();
};
