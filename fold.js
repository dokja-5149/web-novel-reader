// Reflect the moving sheet across the perpendicular bisector between its
// original corner and the corner held by the reader. Only the moving half
// gets reflected. Keep the reverse side's lettering upright.
function paperFold(frame, dir, single, front, reverse) {
  const w = frame.clientWidth / (single ? 1 : 2),
    h = frame.clientHeight,
    edge = dir === 1 ? w : 0;
  const sheet = document.createElement("div");
  sheet.className = "turn";
  sheet.style.cssText =
    "width:" + w + "px;left:" + (!single && dir === 1 ? w : 0) + "px";
  const shadow = document.createElement("div"),
    glint = document.createElement("div");
  shadow.className = "shade";
  glint.className = "shine";
  reverse.classList.add("reverse");
  reverse.append(glint);
  sheet.append(shadow, front, reverse);
  frame.append(sheet);
  function polygon(nx, ny, limit, back) {
    const pts = [
        [0, 0],
        [w, 0],
        [w, h],
        [0, h],
      ],
      result = [];
    for (let i = 0; i < 4; i++) {
      const [x, y] = pts[i],
        [u, v] = pts[(i + 1) % 4];
      const a = x * nx + y * ny - limit,
        b = u * nx + v * ny - limit;
      if (back ? a >= 0 : a <= 0) result.push([x, y]);
      if (a < 0 !== b < 0)
        result.push([x + ((u - x) * a) / (a - b), y + ((v - y) * a) / (a - b)]);
    }
    return (
      "polygon(" +
      result.map(([x, y]) => (back ? w - x : x) + "px " + y + "px").join(",") +
      ")"
    );
  }
  return (fraction, lift = 0.26) => {
    const t = Math.min(0.99999, Math.max(0.00001, fraction));
    const dx = dir * 2 * w * t,
      dy = h * lift * Math.sin(t * Math.PI) * (1 - t * 0.65);
    const mag = Math.hypot(dx, dy),
      x = dx / mag,
      y = dy / mag;
    const k = edge * x + h * y - mag / 2;
    const a = 1 - 2 * x * x,
      b = -2 * x * y,
      d = 1 - 2 * y * y;
    front.style.clipPath = polygon(x, y, k, false);
    reverse.style.clipPath = polygon(x, y, k, true);
    reverse.style.transform =
      "matrix(" +
      [-a, -b, b, d, a * w + 2 * k * x, b * w + 2 * k * y].join(",") +
      ")";
    const angle = (Math.atan2(x, -y) * 180) / Math.PI;
    const distance =
      k - (w * x + h * y) / 2 + (Math.abs(w * x) + Math.abs(h * y)) / 2;
    const depth = Math.min(1, t * 9, (1 - t) * 7);
    glint.style.opacity = shadow.style.opacity = depth;
    glint.style.background =
      "linear-gradient(" +
      -angle +
      "deg, #291c1290 " +
      distance +
      "px,#51341e48 " +
      (distance + 9) +
      "px,#fff9 " +
      (distance + 31) +
      "px,transparent " +
      (distance + 69) +
      "px)";
    shadow.style.background =
      "linear-gradient(" +
      angle +
      "deg,transparent " +
      distance +
      "px,#190e0177 " +
      distance +
      "px, transparent " +
      (distance + 56) +
      "px)";
  };
}
let folding = null;
function finishFold() {
  if (!folding) return;
  const f = folding;
  cancelAnimationFrame(f.raf);
  folding = null;
  if (f.commit) {
    index = f.dest;
    turnFeedback();
  }
  drawSpread();
}
function beginFold(dir) {
  if (folding || !current || scrolling() || zoomed()) return false;
  const dest = index + dir * columns;
  if (dest < 0 || dest >= total()) return false;
  const frame = $("#spread");
  if (!frame) return false;
  if (prefs.transition !== "Curl") {
    const incoming = document.createElement("div");
    incoming.className = "incoming";
    for (let i = 0; i < columns; i++) incoming.append(pageNode(dest + i, i));
    frame.append(incoming);
    frame.style.overflow = "hidden";
    folding = {
      dest,
      dir,
      t: 0,
      commit: false,
      draw(t) {
        if (prefs.transition === "Fade") incoming.style.opacity = t;
        else
          incoming.style.transform =
            "translate" +
            (prefs.transition === "Vertical" ? "Y" : "X") +
            "(" +
            dir * 100 * (1 - t) +
            "%)";
      },
    };
    folding.draw(0);
    waitForSheets(frame);
    return true;
  }
  const old = [...frame.children],
    to = dir > 0 ? columns - 1 : 0;
  const front = old[to];
  const beneath = pageNode(dest + to, to);
  front.replaceWith(beneath);
  const reverse = pageNode(
    columns === 1 ? dest : dest + 1 - to,
    columns === 1 ? 0 : 1 - to,
  );
  folding = {
    dest,
    dir,
    commit: false,
    t: 0,
    draw: paperFold(frame, dir, columns === 1, front, reverse),
  };
  folding.draw(0.0001);
  waitForSheets(frame);
  return true;
}
function waitForSheets(frame) {
  const f = folding;
  const sheets = [...frame.querySelectorAll(".facsimile")];
  if (!sheets.some((el) => !el.querySelector("canvas"))) return;
  const draw = f.draw;
  f.draw = () => {};
  const cover = document.createElement("div");
  cover.className = "incoming";
  for (let i = 0; i < columns; i++) cover.append(pageNode(index + i, i));
  frame.append(cover);
  f.ready = Promise.all(sheets.map((el) => el.ready)).then(() => {
    cover.remove();
    f.draw = draw;
    f.ready = null;
    if (folding === f) draw(f.t);
  });
}
function releaseFold(commit = true) {
  const f = folding;
  if (!f) return;
  f.commit = commit;
  if (f.ready) {
    f.ready.then(() => {
      if (folding === f) releaseFold(commit);
    });
    return;
  }
  let started;
  const start = f.t,
    end = commit ? 1 : 0;
  const duration = Math.max(130, prefs.speed * Math.abs(end - start));
  function tick(now) {
    if (folding !== f) return;
    started ??= now;
    const elapsed = Math.min(1, (now - started) / duration);
    const ease = 0.5 - 0.5 * Math.cos(elapsed * Math.PI);
    f.draw(start + (end - start) * ease);
    if (elapsed === 1) finishFold();
    else f.raf = requestAnimationFrame(tick);
  }
  f.raf = requestAnimationFrame(tick);
}
function turn(dir) {
  if (!current || folding || selecting || panel.open) return;
  if (scrolling()) {
    stage.scrollBy({
      top: dir * stage.clientHeight * 0.88,
      behavior: prefs.still ? "instant" : "smooth",
    });
    return;
  }
  if (prefs.still || prefs.transition === "Instant" || zoomed()) {
    turnFeedback();
    go(index + dir * columns);
    return;
  }
  if (beginFold(dir)) releaseFold();
}
let pointer;
function attachGesture(frame) {
  frame.onpointerdown = (e) => {
    if (selecting || e.button !== 0 || folding || !e.isPrimary) return;
    if (!zoomed()) {
      e.preventDefault();
      window.getSelection()?.removeAllRanges();
    }
    if (zoomed()) {
      if (e.pointerType === "mouse") {
        pointer = {
          pan: true,
          id: e.pointerId,
          x: e.clientX,
          y: e.clientY,
          left: stage.scrollLeft,
          top: stage.scrollTop,
        };
        frame.setPointerCapture(e.pointerId);
      }
      return;
    }
    pointer = {
      x: e.clientX,
      y: e.clientY,
      dir: e.clientX < innerWidth / 2 ? -1 : 1,
      id: e.pointerId,
    };
    frame.setPointerCapture(e.pointerId);
  };
  frame.ondragstart = (e) => e.preventDefault();
  frame.oncontextmenu = (e) => {
    if (!selecting && !zoomed()) e.preventDefault();
  };
  frame.onpointermove = (e) => {
    if (!pointer || pointer.id !== e.pointerId) return;
    if (pointer.pan) {
      stage.scrollTo(
        pointer.left + pointer.x - e.clientX,
        pointer.top + pointer.y - e.clientY,
      );
      return;
    }
    if (prefs.still || prefs.transition === "Instant") return;
    const delta = pointer.x - e.clientX;
    if (
      !folding &&
      Math.abs(delta) > 8 &&
      Math.abs(delta) > Math.abs(pointer.y - e.clientY)
    )
      beginFold(Math.sign(delta));
    if (!folding || folding.raf) return;
    folding.t = Math.min(
      1,
      Math.max(0.001, (delta * folding.dir) / (frame.clientWidth * 0.84)),
    );
    folding.draw(folding.t);
  };
  frame.onpointerup = (e) => {
    if (!pointer || pointer.id !== e.pointerId) return;
    if (pointer.pan) {
      pointer = null;
      return;
    }
    const diff = pointer.x - e.clientX;
    const vertical = Math.abs(pointer.y - e.clientY);
    const distance = Math.abs(diff);
    // A short, deliberate phone swipe should finish even on a wide PDF.
    // Use the release point since touch events can skip the last move.
    const threshold =
      e.pointerType === "touch" ? 16 : Math.min(60, frame.clientWidth * 0.143);
    const swipe = distance >= threshold && distance > vertical;
    if (folding) releaseFold(swipe && diff * folding.dir > 0);
    else if (distance < 9 && vertical < 9) {
      if (
        Math.abs(pointer.x - innerWidth / 2) <
        Math.min(90, frame.clientWidth * 0.14)
      ) {
        pointer = null;
        toggleChrome();
        return;
      }
      spark(e);
      turn(pointer.dir);
    } else if (swipe) turn(Math.sign(diff));
    pointer = null;
  };
  frame.onpointercancel = frame.onlostpointercapture = (e) => {
    if (pointer?.id !== e.pointerId) return;
    pointer = null;
    if (folding && !folding.raf) releaseFold(false);
  };
}
function spark(e) {
  if (!prefs.sparks || prefs.still) return;
  for (let i = 0; i < 14; i++) {
    const s = document.createElement("i");
    s.className = "spark";
    s.style.cssText =
      "left:" +
      e.clientX +
      "px;top:" +
      e.clientY +
      "px;--angle:" +
      (i * 360) / 14 +
      "deg";
    document.body.append(s);
    setTimeout(() => s.remove(), 590);
  }
}
