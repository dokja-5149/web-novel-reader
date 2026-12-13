const native =
  window.Capacitor?.isNativePlatform?.() &&
  Capacitor.getPlatform() === "android"
    ? Capacitor.Plugins.Reading
    : null;
let immersive = false,
  selecting = false,
  hideTimer;
function nativeControls() {
  native?.controls({
    immersive,
    awake: !!(current && prefs.awake && !document.hidden),
    volumeKeys: !!(
      current &&
      prefs.volumeKeys &&
      !selecting &&
      !panel.open &&
      !document.hidden
    ),
  });
}
function focusMode(value) {
  immersive = value;
  nativeControls();
  chromeVisible(!value);
}
function chromeVisible(show) {
  const reader = $("#reader");
  const changed = reader.classList.contains("quiet") === show;
  reader.classList.toggle("quiet", !show);
  clearTimeout(hideTimer);
  if (show && prefs.delay && current)
    hideTimer = setTimeout(() => {
      if (current && !panel.open && !selecting) chromeVisible(false);
    }, prefs.delay * 1000);
  if (current && changed && show && !$("#reader").hidden) {
    reveal($("#reader .bar"), 0, -7);
    reveal($("#dock"), 0, 7);
  }
  if (current && changed) queueLayout();
}
function toggleChrome() {
  chromeVisible($("#reader").classList.contains("quiet"));
}
document.addEventListener("fullscreenchange", () =>
  focusMode(!!document.fullscreenElement),
);
function endFocus() {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  focusMode(false);
}
function turnFeedback() {
  if (prefs.haptic) native?.feedback();
  noise("Paper", prefs.rustle);
}
function field(key, label, values) {
  const value = prefs[key],
    type = typeof value;
  const attrs = ' data-pref="' + key + '"';
  return (
    '<label class="choice"><span>' +
    esc(label) +
    "</span>" +
    (Array.isArray(values)
      ? "<select" +
        attrs +
        ">" +
        values
          .map(
            (v) =>
              "<option " +
              (v === value ? "selected" : "") +
              ">" +
              esc(v) +
              "</option>",
          )
          .join("") +
        "</select>"
      : type === "boolean"
        ? '<input type="checkbox"' + attrs + (value ? " checked" : "") + ">"
        : "<input" +
          attrs +
          ' type="' +
          (type === "number" ? "number" : values || "text") +
          '" ' +
          (type === "number" ? values : "") +
          ' value="' +
          esc(value) +
          '">') +
    "</label>"
  );
}
function advanced() {
  popup(
    "<h2>Reading settings</h2>" +
      typography() +
      "<h4>Reading layout</h4>" +
      field("layout", "Pages", ["Auto", "Single", "Double"]) +
      field("scrollRate", "Auto-scroll px/s (0 off)", 'min="0" max="200"') +
      (!current || doc
        ? "<h4>PDF</h4>" + field("darkPDF", "Invert PDF pages including images")
        : "") +
      field("numberStyle", "Progress label", [
        "Page and percent",
        "Percent",
        "Pages left",
      ]) +
      "<h4>Page animations</h4>" +
      field("transition", "Turn", [
        "Curl",
        "Horizontal",
        "Vertical",
        "Fade",
        "Instant",
      ]) +
      field("speed", "Duration (ms)", 'min="130" max="2000"') +
      "<h4>Focus mode · tap centre to restore</h4>" +
      field("delay", "Hide after seconds (0 off)", 'min="0" max="600"') +
      ["Toolbar", "Arrows", "Progress", "Numbers", "Title", "Chapter", "Guide"]
        .map((k) => field("hide" + k, "Hide " + k.toLowerCase()))
        .join("") +
      atmosphereFields() +
      (native
        ? "<h4>Android</h4>" +
          field("volumeKeys", "Volume keys turn pages") +
          field("haptic", "Page vibration")
        : "<h4>Keyboard shortcuts</h4>" +
          field("nextKey", "Next") +
          field("prevKey", "Previous") +
          field("fullKey", "Fullscreen") +
          field("markKey", "Bookmark")),
    "comfort",
  );
  const nav = document.createElement("nav");
  nav.className = "settingsNav";
  for (const title of all("#inside h4")) {
    const link = document.createElement("button");
    link.textContent = title.textContent.split(" · ")[0];
    link.onclick = () => title.scrollIntoView({ block: "start" });
    nav.append(link);
  }
  $("#inside h2").after(nav);
  bindTypography();
  atmosphere();
  for (const el of all("[data-pref]"))
    el.onchange = () => {
      const key = el.dataset.pref;
      if (!el.checkValidity() || (el.type !== "checkbox" && !el.value.trim())) {
        advanced();
        return;
      }
      if (key.endsWith("Key")) {
        const reserved = [
          "ArrowRight",
          "ArrowLeft",
          "Escape",
          "Home",
          "End",
          "PageUp",
          "PageDown",
          "Backspace",
        ];
        if (
          el.value.length !== 1 ||
          reserved.includes(el.value) ||
          Object.keys(defaults).some(
            (k) => k.endsWith("Key") && k !== key && prefs[k] === el.value,
          )
        ) {
          el.value = prefs[key];
          notify("Choose a single unused character.");
          return;
        }
      }
      prefs[key] =
        el.type === "checkbox"
          ? el.checked
          : el.type === "number"
            ? +el.value
            : el.value;
      if (key === "layout") prefs.singlePage = el.value === "Single";
      if (key.endsWith("Color")) prefs.theme = "Custom";
      applyComfort();
      if (
        current &&
        [
          "face",
          "letter",
          "word",
          "margin",
          "align",
          "leading",
          "paragraph",
          "layout",
          "numberStyle",
        ].includes(key)
      )
        layout();
    };
}
function applyControls() {
  document.body.classList.toggle("darkPDF", prefs.darkPDF);
  for (const key of Object.keys(defaults).filter((k) => k.startsWith("hide")))
    $("#reader").classList.toggle(key, !!prefs[key]);
  if (!native && !document.fullscreenEnabled) $("#full").hidden = true;
}
stage.addEventListener("click", (e) => {
  if (
    (scrolling() || zoomed()) &&
    !selecting &&
    Math.abs(e.clientX - innerWidth / 2) < innerWidth * 0.15
  )
    toggleChrome();
});
let autoFrame;
function autoScroll() {
  cancelAnimationFrame(autoFrame);
  if (
    !current ||
    !scrolling() ||
    !prefs.scrollRate ||
    document.hidden ||
    panel.open ||
    selecting
  )
    return;
  let last = performance.now(),
    carry = 0;
  function step(now) {
    if (!current || !scrolling() || panel.open || document.hidden || selecting)
      return;
    carry += (prefs.scrollRate * Math.min(80, now - last)) / 1000;
    last = now;
    if (carry >= 1) {
      stage.scrollTop += Math.floor(carry);
      carry %= 1;
    }
    if (stage.scrollTop + stage.clientHeight < stage.scrollHeight - 1)
      autoFrame = requestAnimationFrame(step);
  }
  autoFrame = requestAnimationFrame(step);
}
panel.addEventListener("close", autoScroll);
document.addEventListener("visibilitychange", autoScroll);
