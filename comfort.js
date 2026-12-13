const defaults = {
  still: matchMedia("(prefers-reduced-motion:reduce)").matches,
  animated: true,
  clear: false,
  airy: false,
  contrast: false,
  big: false,
  guide: false,
  sparks: true,
  awake: false,
  size: 18,
  zoom: 1,
  theme: "Ivory",
  mode: "book",
  group: "All books",
  ordering: "Recent",
  face: "Reader",
  leading: 1.55,
  letter: 0,
  word: 0,
  paragraph: 0,
  margin: 8.3,
  align: "start",
  paperColor: "#fcf4e5",
  inkColor: "#291c12",
  rate: 1,
  voice: "",
  follow: true,
  statistics: false,
  world: "Original",
  intensity: 100,
  quality: "Auto",
  battery: false,
  ambient: "Off",
  volume: 25,
  rustle: 0,
  numberStyle: "Page and percent",
  facet: "",
  room: "*",
  density: "Auto",
  view: 0,
  scrollRate: 0,
  transition: "Curl",
  speed: 620,
  darkPDF: false,
  singlePage: false,
  layout: "Auto",
  delay: 0,
  volumeKeys: false,
  haptic: false,
  hideToolbar: true,
  hideArrows: true,
  hideProgress: true,
  hideNumbers: true,
  hideTitle: true,
  hideChapter: true,
  hideGuide: true,
  nextKey: "d",
  prevKey: "a",
  fullKey: "f",
  markKey: "b",
};
let prefs = { ...defaults };
try {
  const saved = JSON.parse(localStorage.getItem("novelume-prefs"));
  for (const key of Object.keys(defaults))
    if (acceptableSetting(key, saved?.[key])) prefs[key] = saved[key];
} catch {}
const settings = [
  ["Motion", "still", "Reduce motion", "Instant page turns and a still sky"],
  ["", "animated", "Animated backgrounds", "Moving aurora and drifting stars"],
  [
    "Reading",
    "clear",
    "Readable font",
    "Atkinson Hyperlegible for easier reading",
  ],
  ["", "airy", "Airy spacing", "More room between lines, letters and words"],
  ["Seeing", "contrast", "High contrast", "Darker print and stronger outlines"],
  ["", "big", "Larger interface", "Bigger buttons, labels and menus"],
  [
    "While reading",
    "guide",
    "Reading guide",
    "A highlight follows your pointer in Scroll mode",
  ],
  [
    "",
    "singlePage",
    "Single-page book layout",
    "Turn one page at a time even on desktop",
  ],
  ["", "sparks", "Click sparks", "A small flourish when you tap a page"],
  ["", "awake", "Keep screen awake", "Keep this screen on while reading"],
];
let wakeMessage = "";
let lock = null,
  requesting = false;
async function wake() {
  if (native) return nativeControls();
  const wanted = () => prefs.awake && current && !document.hidden;
  if (!wanted()) {
    await lock?.release();
    lock = null;
    return;
  }
  if (requesting || (lock && !lock.released)) return;
  requesting = true;
  try {
    lock = await navigator.wakeLock.request("screen");
    wakeMessage = "";
    const toggle = $('[data-setting="awake"]');
    if (toggle)
      toggle.previousElementSibling.querySelector("small").textContent =
        "Screen wake lock active while reading.";
    if (!wanted()) {
      await lock.release();
      lock = null;
    }
  } catch {
    prefs.awake = false;
    savePrefs();
    notify("Screen wake lock is unavailable.");
    const el = $('[data-setting="awake"]');
    wakeMessage =
      "This browser declined the screen wake lock. Check power saving and browser permissions.";
    if (el) {
      el.checked = false;
      el.previousElementSibling.querySelector("small").textContent =
        wakeMessage;
    }
  } finally {
    requesting = false;
  }
}
function savePrefs() {
  try {
    localStorage.setItem("novelume-prefs", JSON.stringify(globalSettings()));
  } catch {
    notify("Preference storage is unavailable.");
  }
}
function applyComfort() {
  stopEffects();
  document.body.classList.toggle("battery", !!prefs.battery);
  applyControls();
  styleText();
  atmosphere();
  mix();
  for (const k of ["clear", "airy", "contrast", "big", "still"])
    document.body.classList.toggle(k, !!prefs[k]);
  document.body.classList.toggle("static", !prefs.animated);
  document.body.dataset.paper = prefs.theme;
  document.body.style.setProperty("--type", prefs.size + "px");
  $("#guide").hidden = !(current && scrolling() && prefs.guide);
  savePrefs();
  animateSky();
  wake();
}
function comfort() {
  popup(
    '<h2>Comfort</h2><button id="advanced">Reading settings</button>' +
      settings
        .map(
          ([group, key, label, detail]) =>
            (group ? "<h4>" + group + "</h4>" : "") +
            '<label class="choice"><span>' +
            label +
            "<small>" +
            detail +
            '</small></span><input type="checkbox" data-setting="' +
            key +
            '" ' +
            (prefs[key] ? "checked" : "") +
            "></label>",
        )
        .join("") +
      '<button id="reset">Reset to defaults</button>',
    "comfort",
  );
  $("#advanced").onclick = advanced;
  for (const el of all("[data-setting]"))
    el.onchange = () => {
      const k = el.dataset.setting;
      prefs[k] = el.checked;
      if (k === "singlePage") prefs.layout = el.checked ? "Single" : "Auto";
      if (k === "animated" && el.checked) {
        prefs.still = false;
        $('[data-setting="still"]').checked = false;
      }
      if (k === "still" && el.checked) {
        prefs.animated = false;
        $('[data-setting="animated"]').checked = false;
      }
      if (k === "guide" && el.checked) prefs.mode = "scroll";
      applyComfort();
      if (
        ["big", "airy", "clear", "guide", "singlePage"].includes(k) &&
        current
      )
        layout();
      if (original() && ["clear", "airy"].includes(k))
        el.previousElementSibling.querySelector("small").textContent =
          "Choose Aa → Text view to use this with a PDF.";
    };
  const keep = $('[data-setting="awake"]');
  if (wakeMessage)
    keep.previousElementSibling.querySelector("small").textContent =
      wakeMessage;
  keep.addEventListener("change", () => {
    keep.previousElementSibling.querySelector("small").textContent =
      "Keep this screen on while reading";
  });
  if (!native && !navigator.wakeLock) {
    keep.disabled = true;
    keep.previousElementSibling.querySelector("small").textContent =
      "Unavailable in this browser";
  }
  $("#reset").onclick = () => {
    wakeMessage = "";
    prefs = { ...defaults };
    ordering = prefs.ordering;
    renderShelf();
    applyComfort();
    layout();
    comfort();
  };
}
function appearance() {
  const fixed = original();
  popup(
    "<h2>Appearance</h2>" +
      (doc
        ? '<div class="row"><button id="original" class="' +
          (fixed ? "active" : "") +
          '">Original PDF</button><button id="reflow" class="' +
          (!fixed ? "active" : "") +
          '">Text view</button></div>'
        : "") +
      '<label class="slider">' +
      (fixed ? "Page zoom" : "Text size") +
      ' <output></output><input aria-label="' +
      (fixed ? "Page zoom" : "Text size") +
      '" type="range" ' +
      (fixed
        ? 'min="100" max="250" step="10" value="' + Math.round(prefs.zoom * 100)
        : 'min="13" max="36" step="1" value="' + prefs.size) +
      '"></label>' +
      (fixed
        ? "<small>Zoom in to pan a single page. Choose Text view to resize selectable text.</small>"
        : '<h4>Paper</h4><div class="row">' +
          [
            "Ivory",
            "White",
            "Night",
            "Sepia",
            "Parchment",
            "AMOLED",
            "Midnight",
            "Slate",
            "Custom",
          ]
            .map(
              (t) =>
                '<button data-theme="' +
                t +
                '" class="' +
                (prefs.theme === t ? "active" : "") +
                '">' +
                t +
                "</button>",
            )
            .join("") +
          '</div><p id="sample">The sky was full of stars.</p>') +
      '<button id="moreComfort">Comfort settings</button>',
    "appearance",
  );
  const input = $(".slider input");
  const output = () => {
    $("output").textContent = input.value + (fixed ? "%" : " px");
  };
  output();
  input.oninput = () => {
    if (fixed) prefs.zoom = input.value / 100;
    else prefs.size = +input.value;
    output();
    applyComfort();
    queueLayout();
  };
  input.onchange = () => {
    clearTimeout(resizeTimer);
    layout();
  };
  for (const el of all("[data-theme]"))
    el.onclick = () => {
      prefs.theme = el.dataset.theme;
      applyComfort();
      appearance();
    };
  $("#moreComfort").onclick = comfort;
  if (doc) {
    if (fixed) {
      $("#inside").insertAdjacentHTML(
        "beforeend",
        '<button id="crop">Trim margins</button>',
      );
      $("#crop").onclick = cropMenu;
    }
    $("#original").onclick = () => {
      matches = [];
      foundRange = null;
      stopVoice();
      current.reflow = false;
      layout();
      appearance();
    };
    $("#reflow").onclick = async () => {
      const target = current;
      if (!pdfText) {
        const btn = $("#reflow");
        btn.disabled = true;
        let text = "",
          offsets = [],
          hasText = false;
        try {
          for (let i = 0; i < doc.numPages; i++) {
            btn.textContent = "Reading " + (i + 1) + " / " + doc.numPages;
            const t = await extractPage(doc, i);
            if (current !== target || !btn.isConnected || !panel.open) return;
            offsets.push(text.length);
            if (t) hasText = true;
            text +=
              (t ||
                "No selectable text on this page. Choose Original PDF to see the image.") +
              "\n\n";
          }
          if (!hasText) {
            btn.closest(
              ".row",
            ).nextElementSibling.nextElementSibling.textContent =
              "This PDF has no selectable text. Use page zoom instead.";
            notify("This PDF has no selectable text. Use page zoom.");
            return;
          }
          pdfText = text;
          pdfOffsets = offsets;
        } finally {
          btn.disabled = false;
          btn.textContent = "Text view";
        }
      }
      matches = [];
      foundRange = null;
      stopVoice();
      sourceText = pdfText;
      current.reflow = true;
      layout();
      appearance();
    };
  }
}
document.addEventListener("visibilitychange", () => {
  wake();
  animateSky();
});
stage.onpointermove = (e) => ($("#guide").style.top = e.clientY - 19 + "px");
function acceptableSetting(key, value) {
  if (typeof value !== typeof defaults[key]) return false;
  const bounds = {
    view: [0, 3],
    size: [13, 36],
    zoom: [1, 2.5],
    leading: [1, 2.5],
    margin: [2, 22],
    letter: [0, 6],
    word: [0, 14],
    paragraph: [0, 40],
    speed: [130, 2000],
    delay: [0, 600],
    rate: [0.5, 2],
    scrollRate: [0, 200],
    intensity: [0, 100],
    volume: [0, 100],
    rustle: [0, 100],
  };
  if (typeof value === "number") {
    const [min, max] = bounds[key] || [-Infinity, Infinity];
    return Number.isFinite(value) && value >= min && value <= max;
  }
  if (typeof value === "string") {
    if (key.endsWith("Color")) return /^#[a-f0-9]{6}$/i.test(value);
    if (key === "face")
      return [
        "Reader",
        "Clear",
        "Georgia",
        "sans-serif",
        "monospace",
        "Personal",
      ].includes(value);
    if (key === "align")
      return ["start", "justify", "center", "end"].includes(value);
    return value.length <= 150;
  }
  return true;
}
