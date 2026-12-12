const worlds = {
  Original: "",
  "Moonlit forest":
    "radial-gradient(circle at 18% 24%,#ffffdd 0 3%,#bacef244 3.3%,transparent 15%),linear-gradient(#091633,#34647b)",
  "Rainy window":
    "repeating-linear-gradient(90deg,transparent 0 24%,#091621 24% 25%),linear-gradient(#122031,#476274)",
  Snowfall: "linear-gradient(#273653,#8dabc2)",
  "Cozy fireplace":
    "radial-gradient(ellipse at 50% 95%,#f69638,#69281e 34%,#160d16 70%)",
  "Starry night": "radial-gradient(ellipse at 72% 96%,#3b356c,#05091a 74%)",
  "Northern lights": "linear-gradient(117deg,#06142c,#145a5a,#38265a)",
  "Ocean waves": "linear-gradient(#0d2539,#387d8c 59%,#064359 60%,#041f35)",
  Fireflies: "radial-gradient(ellipse at bottom,#285d36,#061919)",
  "Ancient library":
    "repeating-linear-gradient(#0d070840 0 84px,#925e35 85px,#241611 94px),repeating-linear-gradient(90deg,#46282c 0 12px,#ad884f 13px,#19353d 14px 30px,#532e1e 31px 52px)",
};
function atmosphereFields() {
  return (
    "<h4>Atmosphere</h4>" +
    field("world", "Environment", Object.keys(worlds)) +
    '<div id="vista"></div>' +
    field("intensity", "Particles (%)", 'min="0" max="100"') +
    field("quality", "Quality", ["Auto", "High", "Low"]) +
    field("battery", "Battery saver") +
    "<h4>Audio</h4>" +
    field("ambient", "Ambient sound", ["Off", "Rain", "Surf", "Hearth"]) +
    field("volume", "Ambient volume (%)", 'min="0" max="100"') +
    field("rustle", "Turn volume (%)", 'min="0" max="100"')
  );
}
function atmosphere() {
  const world = prefs.world,
    night = $("#night");
  night.style.background = Object.hasOwn(worlds, world) ? worlds[world] : "";
  $("#forest").style.display =
    world === "Original"
      ? ""
      : ["Moonlit forest", "Snowfall", "Fireflies"].includes(world)
        ? "block"
        : "none";
  $(".lights").style.display = ["Original", "Northern lights"].includes(world)
    ? ""
    : "none";
  if ($("#vista"))
    $("#vista").style.background = getComputedStyle(night).background;
  document.body.classList.toggle("static", !prefs.animated || prefs.battery);
}
function drawWorld(ctx, w, h, t) {
  const world = prefs.world;
  if (world === "Ocean waves") {
    ctx.strokeStyle = "#bfecff55";
    for (let i = 0; i < 15; i++) {
      ctx.beginPath();
      for (let x = 0; x <= w + 6; x += 6)
        ctx.lineTo(
          x,
          h * (0.61 + i * 0.025) +
            5 * Math.sin(x / 39 + i + t) +
            4 * Math.cos(x / 59 - t * 0.5),
        );
      ctx.stroke();
    }
  }
  if (world === "Cozy fireplace") {
    for (let i = 0; i < 19; i++) {
      ctx.fillStyle = i % 2 ? "#ffb03b77" : "#ffea7b55";
      ctx.beginPath();
      ctx.ellipse(
        w * (0.32 + 0.02 * i),
        h * 0.89,
        22,
        h * (0.1 + 0.064 * Math.sin(t * 4 + i)),
        0.35 * Math.cos(t + i),
        0,
        7,
      );
      ctx.fill();
    }
  }
}
let audioContext, bed, bedName;
function noise(kind, volume) {
  if (!volume || !window.AudioContext) return;
  const ctx = (audioContext ??= new AudioContext());
  ctx.resume().catch(() => {});
  const turn = kind === "Paper",
    duration = turn ? 0.21 : 8;
  const buffer = ctx.createBuffer(
      1,
      Math.floor(ctx.sampleRate * duration),
      ctx.sampleRate,
    ),
    samples = buffer.getChannelData(0);
  let prev = 0;
  for (let i = 0; i < samples.length; i++) {
    const f = i / samples.length,
      n = Math.random() * 2 - 1;
    prev = 0.98 * prev + 0.02 * n;
    samples[i] = turn
      ? n * Math.sin(Math.PI * f) ** 2
      : kind === "Surf"
        ? prev * (2 + Math.sin(f * Math.PI * 4))
        : kind === "Hearth"
          ? prev + (Math.random() < 0.0005 ? n : 0)
          : n * 0.17 + prev * 0.5;
  }
  const src = ctx.createBufferSource(),
    gain = ctx.createGain();
  src.buffer = buffer;
  src.loop = !turn;
  gain.gain.value = volume / 250;
  src.connect(gain).connect(ctx.destination);
  src.start();
  return src;
}
function mix() {
  const name =
    current && !document.hidden && prefs.volume ? prefs.ambient : "Off";
  const id = name + prefs.volume;
  if (id === bedName) return;
  bed?.stop();
  bed = null;
  bedName = id;
  if (name !== "Off") bed = noise(name, prefs.volume);
}
document.addEventListener("visibilitychange", mix);
