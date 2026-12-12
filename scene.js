const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)];
const icons = {
  download: "M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5",
  people:
    "M15 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM3 21v-2a5 5 0 0 1 5-5h5a5 5 0 0 1 5 5v2M18 5a4 4 0 0 1 0 7m1 3q3 1 3 6",
  play: "M6 4v16l13-8z",
  pause: "M8 5v14M16 5v14",
  stop: "M5 5h14v14H5z",
  audio:
    "M3 14v-2a9 9 0 0 1 18 0v2 M3 14a2 2 0 0 1 2-2h2v8H5a2 2 0 0 1-2-2z M21 14a2 2 0 0 0-2-2h-2v8h2a2 2 0 0 0 2-2z",
  journal: "M6 3h14v18H6z M3 7h5M3 12h5M3 17h5M11 8h6M11 12h4",
  highlight: "M5 17l-2 4h5l1-2m-4-2 5 2 11-11-5-5zM12 7l5 5M12 21h9",
  check: "M4 4h16v16H4z M8 12l3 3 5-6",
  book: "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14",
  settings:
    "M9 4l1-2h4l1 2 2 1 2-.4 2 3-1 2v4l1 2-2 3-2-.4-2 1-1 2h-4l-1-2-2-1-2 .4-2-3 1-2v-4l-1-2 2-3 2 .4z M15.5 12a3.5 3.5 0 11-7 0 3.5 3.5 0 017 0",
  plus: "M5 12h14M12 5v14",
  close: "M5 5l14 14M5 19L19 5",
  search: "M17 10a7 7 0 11-14 0 7 7 0 0114 0m-2 5 6 6",
  sort: "M3 6h12M3 11h9M3 16h6M18 5v15m-4-4 4 4 4-4",
  back: "M15 5l-7 7 7 7",
  next: "M9 5l7 7-7 7",
  list: "M3 6h1m4 0h13M3 12h1m4 0h13M3 18h1m4 0h13",
  scroll: "M6 3h13v18H5V3h1M9 8h6m-6 4h6m-6 4h4",
  full: "M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6",
  mark: "M5 3h14v18l-7-5-7 5z",
  upload: "M12 16V3m-5 5 5-5 5 5M3 15v5h18v-5",
  pen: "M3 21l5-1L21 7l-4-4L4 16zM14 6l4 4",
  more: "M5 12h.3m6.6 0h.3m6.6 0h.3",
};
function icon(k) {
  return (
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' +
    (k === "more" ? 3.5 : 1.7) +
    '" stroke-linejoin="round" stroke-linecap="round"><path d="' +
    icons[k] +
    '"/></svg>'
  );
}
all("[data-icon]").forEach((i) => (i.outerHTML = icon(i.dataset.icon)));
// Reproducible, resolution independent mountain ridges and branching silhouettes.
let seed = 164;
function random() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}
function forest() {
  let svg = "";
  for (let layer = 0; layer < 4; layer++) {
    let path = "M-10 400",
      trees = "";
    for (let x = -10; x <= 1620; x += 5) {
      const edge = Math.abs(x - 800) / 800;
      const y =
        354 -
        190 * edge ** 1.55 +
        layer * 35 +
        Math.sin(x * 0.014 + layer * 2) * 25 +
        Math.sin(x * 0.041) * 8 +
        random() * 7;
      path += "L" + x + " " + Math.round(y);
      if (layer > 0 && random() < 0.42) {
        const h = (20 + random() * 52) * edge * layer * 0.69;
        trees +=
          '<use href="#pine" transform="translate(' +
          x +
          " " +
          (y + 12) +
          ") scale(" +
          h / 100 +
          ')"/>';
      }
    }
    svg +=
      '<g fill="' +
      ["#166268", "#10484e", "#082e37", "#041b24"][layer] +
      '"><path d="' +
      path +
      'V440H-10Z"/>' +
      trees +
      "</g>";
  }
  $("#forest").innerHTML =
    '<svg viewBox="0 0 1600 400" preserveAspectRatio="none"><defs><path id="pine" d="M0 -105L-6 -78 -3 -80 -10 -62 -5 -65 -14 -48 -7 -52 -19 -31 -9 -34 -23 -12 -3 -17 -3 3 3 3 3 -17 23 -12 9 -34 19 -31 7 -52 14 -48 5 -65 10 -62 3 -80 6 -78Z"/></defs>' +
    svg +
    "</svg>";
}
forest();
const stars = Array.from({ length: 210 }, () => [
  random(),
  random(),
  0.4 + random() ** 4 * 1.7,
  random() * 30,
]);
let skyFrame;
function animateSky() {
  cancelAnimationFrame(skyFrame);
  const canvas = $("#stars"),
    ctx = canvas.getContext("2d"),
    low =
      prefs.battery ||
      prefs.quality === "Low" ||
      (prefs.quality === "Auto" && native),
    d = Math.min(low ? 1 : 2, devicePixelRatio);
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  canvas.width = w * d;
  canvas.height = h * d;
  ctx.scale(d, d);
  const particles = stars.slice(
    0,
    Math.round(((low ? 90 : 210) * prefs.intensity) / 100),
  );
  let previous = -100;
  function frame(time) {
    if (!prefs.battery && !prefs.still && prefs.animated && !document.hidden)
      skyFrame = requestAnimationFrame(frame);
    if (time - previous < (low ? 48 : 16)) return;
    previous = time;
    const t = time / 1000;
    ctx.clearRect(0, 0, w, h);
    ctx.globalAlpha = 1;
    drawWorld(ctx, w, h, t);
    for (const [u, v, r, k] of particles) {
      const x = u * w + Math.sin(k + t * 0.34) * 10,
        y = (v * h - ((t * (2 + r * 2)) % h) + h) % h;
      ctx.globalAlpha = 0.5 + 0.4 * Math.sin(t * 1.6 + k);
      ctx.fillStyle = k > 15 ? "#ffe298" : "#bafaff";
      if (prefs.world === "Rainy window") {
        ctx.fillRect(x, (v * h + t * 340) % h, 1, 18);
        continue;
      }
      if (prefs.world === "Snowfall") {
        ctx.fillStyle = "white";
        ctx.beginPath();
        ctx.arc(x, (v * h + t * (22 + r * 12)) % h, r + 1, 0, 7);
        ctx.fill();
        continue;
      }
      if (prefs.world === "Fireflies" || prefs.world === "Cozy fireplace")
        ctx.fillStyle = prefs.world === "Fireflies" ? "#eeff60" : "#ffa044";
      ctx.beginPath();
      ctx.arc(x, y, r * 0.76, 0, 7);
      ctx.fill();
      if (r > 1.92) {
        ctx.fillRect(x - 0.42, y - 5, 0.84, 10);
        ctx.fillRect(x - 4, y - 0.4, 8, 0.8);
      }
    }
  }
  frame(0);
}
