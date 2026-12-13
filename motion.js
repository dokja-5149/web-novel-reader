// Short interface transitions never delay navigation or change page-turn state.
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const activeEffects = new Map();
function motionEnabled() {
  return (
    !document.hidden && !prefs.still && !prefs.battery && !reducedMotion.matches
  );
}
function stopEffects() {
  if (motionEnabled()) return;
  for (const effect of activeEffects.values()) effect.cancel();
  activeEffects.clear();
}
document.addEventListener("visibilitychange", stopEffects);
reducedMotion.addEventListener?.("change", stopEffects);
function tween(el, frames, duration = 220, delay = 0) {
  if (!motionEnabled() || !el?.animate || !el.isConnected) return;
  activeEffects.get(el)?.cancel();
  const effect = el.animate(frames, {
    duration,
    delay,
    fill: "backwards",
    easing: "cubic-bezier(.2,.75,.25,1)",
  });
  activeEffects.set(el, effect);
  effect.onfinish = effect.oncancel = () => {
    if (activeEffects.get(el) === effect) activeEffects.delete(el);
  };
}
function reveal(el, x = 0, y = 6, duration = 220, delay = 0) {
  tween(
    el,
    [
      { opacity: 0.25, translate: x + "px " + y + "px" },
      { opacity: 1, translate: "0 0" },
    ],
    duration,
    delay,
  );
}
let shelfState;
function shelfArrival() {
  const state = JSON.stringify([
    prefs.room,
    prefs.view,
    prefs.group,
    prefs.facet,
    prefs.density,
    ordering,
    library.length,
  ]);
  if (state === shelfState) return;
  shelfState = state;
  if (!motionEnabled() || picking || current || $("#query").value) return;
  const shelf = $("#shelf");
  const items = shelf.getElementsByClassName("item");
  for (let i = 0; i < Math.min(items.length, native ? 10 : 16); i++) {
    const el = items[i];
    const delay = Math.min(8, i) * 18;
    if (prefs.view === 3) {
      tween(
        el,
        [
          { opacity: 0.4, translate: "0 -9px", rotate: "-1.5deg" },
          { opacity: 1, translate: "0 0", rotate: "0deg" },
        ],
        280,
        delay,
      );
    } else if (prefs.view === 2) reveal(el, -9, 0, 200, delay);
    else reveal(el, 0, 12, 280, delay);
  }
  if (!library.length) reveal(shelf.querySelector(".drop"));
}
