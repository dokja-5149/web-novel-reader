const edges = ["Top", "Right", "Bottom", "Left"];
function margins(n) {
  const crop = current.crops?.[n] || current.crops?.all;
  return edges.map((_, i) => Math.max(0, Math.min(45, Number(crop?.[i]) || 0)));
}
function blit(bitmap, canvas, [t, r, b, l]) {
  const w = bitmap.width,
    h = bitmap.height;
  canvas.width = Math.max(1, Math.round((w * (100 - l - r)) / 100));
  canvas.height = Math.max(1, Math.round((h * (100 - t - b)) / 100));
  canvas
    .getContext("2d")
    .drawImage(bitmap, -Math.round((l * w) / 100), -Math.round((t * h) / 100));
}
function detectMargins(bitmap) {
  const { width: w, height: h } = bitmap;
  const pixels = bitmap.getContext("2d").getImageData(0, 0, w, h).data;
  let box = [h, w, h, w];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = 4 * (y * w + x);
      if (Math.min(pixels[i], pixels[i + 1], pixels[i + 2]) < 235) {
        box[0] = Math.min(box[0], y);
        box[1] = Math.min(box[1], w - 1 - x);
        box[2] = Math.min(box[2], h - 1 - y);
        box[3] = Math.min(box[3], x);
      }
    }
  return box[0] === h
    ? [0, 0, 0, 0]
    : box.map((v, i) =>
        Math.max(0, Math.min(45, Math.floor((100 * v) / (i % 2 ? w : h)) - 2)),
      );
}
async function cropMenu() {
  const target = current,
    n = index;
  popup("<h2>Trim PDF margins</h2><p>Preparing preview…</p>");
  const bitmap = await pdfImage(n, 600);
  if (current !== target || !panel.open) return;
  popup(
    "<h2>Trim page " +
      (n + 1) +
      '</h2><canvas id="preview"></canvas><p>Percent removed from each edge. The original file stays intact.</p><div class="row">' +
      edges
        .map(
          (edge, i) =>
            "<label>" +
            edge +
            '<input class="edge" type="number" min="0" max="45" value="' +
            margins(n)[i] +
            '"></label>',
        )
        .join("") +
      '</div><div class="row"><button id="detect">Detect</button><button id="zero">Zero</button><button id="one">Apply to page</button><button id="every">Apply to book</button><button id="uncrop">Reset book</button></div>',
  );
  const inputs = all(".edge");
  const values = () => inputs.map((el) => Math.max(0, Math.min(45, +el.value)));
  const preview = () => blit(bitmap, $("#preview"), values());
  inputs.forEach((el) => (el.oninput = preview));
  const set = (vals) => {
    inputs.forEach((el, i) => (el.value = vals[i]));
    preview();
  };
  $("#detect").onclick = () => set(detectMargins(bitmap));
  $("#zero").onclick = () => set([0, 0, 0, 0]);
  function apply(crops) {
    current.crops = crops;
    panel.close();
    layout();
  }
  $("#one").onclick = () => apply({ ...current.crops, [n]: values() });
  $("#every").onclick = () => apply({ all: values() });
  $("#uncrop").onclick = () => apply({});
  preview();
}
function adjustZoom(scale) {
  if (!original() || folding) return;
  const x = (stage.scrollLeft + stage.clientWidth / 2) / pageW,
    y = (stage.scrollTop + stage.clientHeight / 2) / (pageH + 12) - index;
  prefs.zoom = Math.max(1, Math.min(2.5, Math.round(scale * 100) / 100));
  savePrefs();
  layout();
  if (zoomed())
    stage.scrollTo(
      x * pageW - stage.clientWidth / 2,
      scrolling()
        ? (index + y) * (pageH + 12) - stage.clientHeight / 2
        : Math.max(0, (pageH - stage.clientHeight) / 2),
    );
}
stage.addEventListener(
  "wheel",
  (e) => {
    if (original() && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      adjustZoom(prefs.zoom - Math.sign(e.deltaY) * 0.1);
    }
  },
  { passive: false },
);
let pinch;
const spanOf = ([a, b]) =>
  Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
stage.addEventListener(
  "touchstart",
  (e) => {
    if (original() && e.touches.length === 2) {
      e.preventDefault();
      pointer = null;
      if (folding && !folding.raf) finishFold();
      pinch = { start: spanOf(e.touches), scale: prefs.zoom };
    }
  },
  { passive: false },
);
stage.addEventListener(
  "touchmove",
  (e) => {
    if (!pinch || e.touches.length !== 2) return;
    e.preventDefault();
    pinch.next = Math.max(
      1,
      Math.min(2.5, (pinch.scale * spanOf(e.touches)) / pinch.start),
    );
    stage.firstElementChild.style.scale = pinch.next / pinch.scale;
  },
  { passive: false },
);
stage.ontouchend = stage.ontouchcancel = () => {
  if (!pinch) return;
  if (stage.firstElementChild) stage.firstElementChild.style.scale = "";
  if (pinch.next) adjustZoom(pinch.next);
  pinch = null;
};
