// A reserved non-UUID key keeps empty libraries without changing the v1 schema.
const catalogKey = "library-names";
const starterRooms = ["Web Novels", "Light Novels"];
let rooms = [];
function validRoom(name) {
  return (
    typeof name === "string" &&
    name === name.trim() &&
    name.length > 0 &&
    name.length <= 60 &&
    !["*", "all libraries", "unassigned"].includes(name.toLowerCase())
  );
}
function roomList(names, books) {
  return [
    ...new Set([...names, ...books.map((b) => b.room)].filter(validRoom)),
  ].sort((a, b) => a.localeCompare(b));
}
function activeBooks() {
  if (prefs.room === "*") return library;
  return library.filter((b) => (b.room || "") === prefs.room);
}
// Keep any custom library created under the same name in older versions distinct.
function roomLabel(name) {
  if (!name) return "My Books";
  if (name === "*") return "All libraries";
  return name.toLowerCase() === "my books" ? name + " (custom)" : name;
}
function newRoomAllowed(name) {
  return validRoom(name) && name.toLowerCase() !== "my books";
}
function roomOptions(selected, names = rooms, includeAll = false) {
  const options = [...(includeAll ? ["*"] : []), ...names, ""];
  return options
    .map(
      (name) =>
        '<option value="' +
        esc(name) +
        '" ' +
        (selected === name ? "selected" : "") +
        ">" +
        esc(roomLabel(name)) +
        "</option>",
    )
    .join("");
}
function switchRoom(name) {
  picking = false;
  picked.clear();
  prefs.room = name;
  prefs.group = "All books";
  prefs.facet = "";
  $("#query").value = "";
  savePrefs();
  renderShelf();
}
function roomCounts() {
  const counts = new Map();
  for (const b of library)
    counts.set(b.room || "", (counts.get(b.room || "") || 0) + 1);
  return counts;
}
function drawRooms() {
  $("#shelfView").value = prefs.view;
  $("#densityRow").hidden = prefs.view !== 3;
  $("#density").value = prefs.density;
  const select = $("#room");
  select.innerHTML = roomOptions(prefs.room, rooms, true);
  const counts = roomCounts();
  for (const option of select.options)
    option.textContent +=
      " · " +
      (option.value === "*" ? library.length : counts.get(option.value) || 0);
}

function manageRooms() {
  popup(
    '<h2>Libraries</h2><form class="roomForm" id="newRoom"><label>New library<input required maxlength="60" placeholder="e.g. Manga" name="name"></label><button class="primary">Create and open</button></form><div id="roomRows"></div>',
  );
  const counts = roomCounts();
  for (const name of rooms) {
    const row = document.createElement("div");
    row.className = "roomRow";
    row.innerHTML =
      '<button class="enterRoom">' +
      esc(roomLabel(name)) +
      " <small>" +
      (counts.get(name) || 0) +
      '</small></button><button class="renameRoom">Rename</button>';
    const box = document.createElement("input");
    box.type = "checkbox";
    box.value = name;
    box.setAttribute("aria-label", "Select " + name);
    box.onchange = updateRoomActions;
    row.prepend(box);
    row.querySelector(".enterRoom").onclick = () => {
      panel.close();
      switchRoom(name);
    };
    row.querySelector(".renameRoom").onclick = () => {
      popup(
        '<h2>Rename library</h2><form id="renameRoom"><label>Name<input name="name" maxlength="60" required value="' +
          esc(name) +
          '"></label><button class="primary">Save name</button></form>',
      );
      $("#renameRoom").onsubmit = (e) => saveRoom(e, name);
    };
    $("#roomRows").append(row);
  }
  if (rooms.length) {
    $("#roomRows").insertAdjacentHTML(
      "beforebegin",
      '<div class="row"><button id="allRooms">Select all</button><button id="roomActions" disabled>Manage selected</button></div>',
    );
    $("#allRooms").onclick = () => {
      const select = selectedRooms().length !== rooms.length;
      for (const box of all(".roomRow input")) box.checked = select;
      updateRoomActions();
    };
    $("#roomActions").onclick = roomActions;
  }
  $("#newRoom").onsubmit = (e) => saveRoom(e);
}
async function changeRooms(sources, destination, create, keep = false) {
  // Apply changes to fresh records in one transaction, including empty libraries.
  await transaction(["books", "files"], (books, files) => {
    const request = files.get(catalogKey);
    request.onsuccess = () => {
      const names = (request.result ?? rooms).filter(
        (name) => keep || !sources.includes(name),
      );
      if (create) names.push(destination);
      files.put(roomList(names, []), catalogKey);
    };
    if (!sources.length) return;
    const cursor = books.openCursor();
    cursor.onsuccess = () => {
      const row = cursor.result;
      if (!row) return;
      if (sources.includes(row.value.room))
        row.update({ ...row.value, room: destination });
      row.continue();
    };
  });
}
async function saveRoom(event, old) {
  event.preventDefault();
  const name = new FormData(event.target).get("name").trim();
  if (
    !newRoomAllowed(name) ||
    rooms.some((r) => r !== old && r.toLowerCase() === name.toLowerCase())
  )
    return notify("Choose a unique name other than All libraries or My Books.");
  await changeRooms(old ? [old] : [], name, true);
  panel.close();
  await refresh();
  switchRoom(name);
}

const selectedRooms = () => all(".roomRow input:checked").map((el) => el.value);
function updateRoomActions() {
  const count = selectedRooms().length;
  $("#roomActions").disabled = !count;
  $("#roomActions").textContent = "Manage selected (" + count + ")";
  $("#allRooms").textContent =
    count === rooms.length ? "Clear all" : "Select all";
}
function roomActions() {
  const sources = selectedRooms();
  const others = rooms.filter((r) => !sources.includes(r));
  const count = library.filter((b) => sources.includes(b.room)).length;
  popup(
    "<h2>Manage libraries</h2><p>" +
      esc(sources.join(" · ")) +
      "</p><p>" +
      count +
      ' books. Removing libraries keeps all books, reading progress and notes.</p><div class="roomForm"><label>Move books to<select id="roomTarget">' +
      roomOptions("", others) +
      '</select></label><div class="row"><button id="emptyRooms">Move books only</button><button id="removeRooms">Delete libraries</button><button id="cancelRooms">Cancel</button></div></div>',
  );
  $("#cancelRooms").onclick = manageRooms;
  $("#emptyRooms").disabled = !count;
  $("#emptyRooms").onclick = () => apply(false);
  $("#removeRooms").onclick = () => apply(true);
  async function apply(remove) {
    const dest = $("#roomTarget").value;
    if (
      !confirm(
        (remove
          ? "Delete " + sources.length + " libraries and move "
          : "Move ") +
          count +
          " books to " +
          roomLabel(dest) +
          "? No books will be deleted.",
      )
    )
      return;
    await changeRooms(sources, dest, false, !remove);
    panel.close();
    await refresh();
    switchRoom(dest);
  }
}
