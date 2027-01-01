"use strict";
let reading = false;
const canvas = $("surface"),
  ctx = canvas.getContext("2d"),
  swipe = $("swipe"),
  divider = swipe.querySelector("input");
const lookup = new Uint8Array(256);
D.groups.forEach((group, i) => group.forEach((code) => (lookup[code] = i)));
const colors = {
  11: 0x327caa,
  21: 0xd3a176,
  22: 0xe39364,
  23: 0xe57e54,
  24: 0xf7bc8c,
  31: 0xd9c090,
  41: 0x568049,
  42: 0x20543d,
  43: 0x376846,
  52: 0x7c944f,
  71: 0x9caa68,
  81: 0xb9b575,
  82: 0xcfbd81,
  90: 0x277269,
  95: 0x4c9282,
};
const palette = ["#5f9b57", "#ed935c", "#53a8e4", "#44a398", "#c8bf81"];
const paths = D.counties.map((c) => {
  let p = new Path2D();
  for (const ring of c.rings) {
    ring.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
    p.closePath();
  }
  return p;
});
const view = { x: 1500, y: 2750, z: 1 },
  cache = new Map(),
  pointers = new Map();
let W,
  H,
  dpr,
  frame,
  version = 0,
  moved,
  dirty = false;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// Two four-bit class indices per byte. Every fifth year is independent.
// Other years store the exact bit changes from the previous grid.
const classes = [0, ...D.groups.flat()];
const pending = new Map();
async function unpack(year) {
  const response = await fetch("data/annual/" + year + ".bin");
  if (!response.ok) throw Error("Missing map for " + year);
  const stream = response.body.pipeThrough(new DecompressionStream("gzip"));
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  if (bytes.length !== D.width * D.height / 2) throw Error("Invalid map grid");
  return bytes;
}
function load(year) {
  if (cache.has(year)) return Promise.resolve(cache.get(year));
  if (pending.has(year)) return pending.get(year);
  const task = (async () => {
    const [bytes, previous] = await Promise.all([
      unpack(year), year % 5 ? load(year - 1) : null
    ]);
    if (previous) {
      const old = previous.layer.bytes;
      for (let i = 0; i < bytes.length; i++) bytes[i] ^= old[i];
    }
    const result = {layer: {bytes, year}};
    // Keep the comparison baseline available throughout playback.
    if (cache.size >= 3) {
      const oldest = [...cache.keys()].find(y => state.mode === "cover" || y !== state.a);
      cache.delete(oldest);
    }
    cache.set(year, result);
    return result;
  })().finally(() => pending.delete(year));
  pending.set(year, task);
  return task;
}
function difference(start, end, k) {
  return {...end.layer, before: start.layer.bytes, baseline: start.layer.year, k};
}
const tiles = new Map();
function tile(layer, x, y, step) {
  const key = [layer.year, layer.baseline, layer.k, x, y, step].join("/");
  if (tiles.has(key)) return tiles.get(key);
  const surface = document.createElement("canvas");
  surface.width = surface.height = 500 / step;
  const c = surface.getContext("2d");
  const image = c.createImageData(surface.width, surface.height);
  const p = image.data;
  const {bytes, before, k} = layer;
  let i = 0;
  for (let row = y + step - 1; row < y + 500; row += step) {
    for (let col = x + step - 1; col < x + 500; col += step) {
      const index = (row * D.width + col) >> 1;
      const shift = col % 2 ? 0 : 4;
      const code = classes[(bytes[index] >> shift) & 15];
      let rgb = colors[code];
      if (before) {
        const was = lookup[classes[(before[index] >> shift) & 15]] === k;
        const now = lookup[code] === k;
        rgb = was ? (now ? 0x406359 : 0xff8b58) : (now ? 0x9bf3a5 : 0x203935);
      }
      p[i++] = rgb >> 16;
      p[i++] = (rgb >> 8) & 255;
      p[i++] = rgb & 255;
      p[i++] = 255;
    }
  }
  c.putImageData(image, 0, 0);
  if (tiles.size >= 48) tiles.delete(tiles.keys().next().value);
  tiles.set(key, surface);
  return surface;
}
function paintLayer(layer, ox, oy, z) {
  if (!layer.bytes) return ctx.drawImage(layer, 0, 0, D.width, D.height);
  const step = z * dpr >= 0.5 ? 1 : 2;
  const left = Math.max(0, Math.floor(-ox / z / 500) * 500);
  const top = Math.max(0, Math.floor(-oy / z / 500) * 500);
  for (let y = top; y < Math.min(D.height, (H - oy) / z); y += 500)
    for (let x = left; x < Math.min(D.width, (W - ox) / z); x += 500)
      ctx.drawImage(tile(layer, x, y, step), x, y, 500, 500);
}
function positionSlider() {
  swipe.style.setProperty("--width", W + "px");
  swipe.style.setProperty("--position", W * state.split + "px");
  swipe.style.left = state.split * 100 + "%";
  divider.value = state.split * 100;
  divider.style.width = W * 0.9 + 16 + "px";
  divider.style.left = W * (0.05 - state.split) - 8 + "px";
}
divider.oninput = () => {
  state.split = divider.value / 100;
  positionSlider();
  draw();
};
async function prepareYear(year) {
  // A failed speculative request gets a normal retry and error UI in updateMap.
  await Promise.allSettled([
    load(year),
    state.mode !== "cover" && year !== state.a ? load(state.a) : null,
  ]);
}
async function updateMap() {
  const { a, b, k } = state,
    mode = a === b ? "cover" : state.mode,
    seq = ++version;
  const labels =
    mode === "change" ? ["Loss", "Gain", "Retained", "Neither year"] : M.names;
  const chips =
    mode === "change" ? ["#ff8b58", "#9bf3a5", "#406359", "#203935"] : palette;
  $("legend").innerHTML = labels
    .map(
      (label, i) =>
        `<span><b style="background:${chips[i]}"></b>${label}</span>`,
    )
    .join("");
  if (mode === "change")
    $("legend").insertAdjacentHTML(
      "afterbegin",
      "<strong>" + M.names[k] + "</strong>",
    );
  swipe.hidden = mode !== "split";
  swipe.firstElementChild.textContent = a;
  swipe.children[2].textContent = b;
  positionSlider();
  // Never cover an existing map with a loading message on year changes.
  const status = $("loading");
  status.hidden = Boolean(frame);
  if (!frame) status.textContent = "Opening map…";
  const delay = setTimeout(() => {
    if (seq === version) $("timeline").setAttribute("aria-busy", "true");
  }, 450);
  try {
    if (pending.size) {
      await Promise.allSettled([...pending.values()]);
      if (seq !== version) return false;
    }
    const [start, end] = await Promise.all([
      mode === "cover" ? null : load(a),
      load(b),
    ]);
    if (seq !== version) return false;
    frame = {
      mode,
      left: start?.layer,
      right: mode === "change" ? difference(start, end, k) : end.layer,
    };
    $("loading").hidden = true;
    draw();
    return true;
  } catch (err) {
    if (seq === version) {
      frame = null;
      draw();
      status.textContent = "Map unavailable. Reload to retry.";
      status.hidden = false;
      console.error(err);
    }
    return false;
  } finally {
    clearTimeout(delay);
    if (seq === version) $("timeline").removeAttribute("aria-busy");
  }
}
function initialView() {
  view.x = 1510;
  view.y = 2890;
  view.z = Math.max(W / 2920, H / 2300);
  draw();
}
// Keep the same ground point above the timeline or under the field-note pin.
function lift(h) {
  return reading ? h * 0.1 : Math.min(57, h * 0.12);
}
function fitScale(w, h) {
  return Math.min(Math.max(1, W - 55) / w, Math.max(H * 0.42, H - 245) / h) * 0.95;
}
function fitView() {
  const [x, y, r, b] = state.id
    ? D.counties[state.id - 1].bounds
    : [0, 0, D.width, D.height];
  view.z = fitScale(r - x, b - y);
  view.x = (x + r) / 2;
  view.y = (y + b) / 2 + lift(H) / view.z;
  draw();
}
function resize() {
  const oldH = H;
  if (!canvas.clientWidth || !canvas.clientHeight) return;
  W = canvas.clientWidth;
  H = canvas.clientHeight;
  dpr = Math.min(2, devicePixelRatio || 1);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  positionSlider();
  if (oldH) {
    view.y += (lift(H) - lift(oldH)) / view.z;
    draw();
  } else if (reading) centerNote();
  else if (state.id) fitView();
  else initialView();
}
function draw() {
  if (dirty) return;
  dirty = true;
  requestAnimationFrame(paint);
}
function paint() {
  dirty = false;
  const { x, y, z } = view;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = "#112d29";
  ctx.fillRect(0, 0, W, H);
  if (!frame) return;
  const ox = W / 2 - x * z,
    oy = H / 2 - y * z;
  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(z, z);
  ctx.imageSmoothingEnabled = z < 1;
  ctx.imageSmoothingQuality = "high";
  paintLayer(frame.right, ox, oy, z);
  if (frame.mode === "split") {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, (W * state.split - ox) / z, D.height);
    ctx.clip();
    paintLayer(frame.left, ox, oy, z);
    ctx.restore();
  }
  const mask = new Path2D();
  mask.rect(0, 0, D.width, D.height);
  for (const [i, p] of paths.entries()) {
    if (reading || !state.id || state.id === i + 1) mask.addPath(p);
    ctx.strokeStyle = "#fcffe795";
    ctx.lineWidth = 0.8 / z;
    if (!reading) ctx.stroke(p);
  }
  ctx.fillStyle = state.id ? "#051c2299" : "#081d2566";
  if (!reading) ctx.fill(mask, "evenodd");
  if (!reading && state.id) {
    ctx.strokeStyle = "#f1ffb3";
    ctx.lineWidth = 2 / z;
    ctx.stroke(paths[state.id - 1]);
  }
  ctx.restore();
  const taken = [];
  if (reading) drawNote(ox,oy,z,taken);
  for (const [name, [px, py]] of Object.entries(D.cities)) {
    const sx = ox + px * z,
      sy = oy + py * z;
    if (
      sx < 5 ||
      sx > W - 10 ||
      sy < 15 ||
      sy > H - 135 ||
      (sx < 375 && sy < 83) ||
      (sx > W - 135 && sy < 185)
    )
      continue;
    const big = taken.length < 4;
    ctx.font = (big ? "800 14" : "700 12") + "px Manrope, sans-serif";
    const w = ctx.measureText(name).width + 15;
    if (
      sx + w > W ||
      taken.some(
        ([xx, yy, ww]) =>
          Math.abs(yy - sy) < 28 && sx < xx + ww + 12 && sx + w + 12 > xx,
      )
    )
      continue;
    taken.push([sx, sy, w]);
    ctx.beginPath();
    ctx.arc(sx, sy, 3, 0, 2 * Math.PI);
    ctx.fillStyle = "white";
    ctx.strokeStyle = "#112721ba";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fill();
    ctx.lineJoin = "round";
    ctx.textBaseline = "middle";
    ctx.strokeText(name, sx + 8, sy);
    ctx.fillText(name, sx + 8, sy);
  }
  const km =
    [1, 2, 5, 10, 20, 50, 100]
      .filter((n) => ((n * 1000) / 90) * z < 105)
      .at(-1) || 1;
  $("scale").style.width = ((km * 1000) / 90) * z + "px";
  $("scale").textContent = km + " km";
}
function at(x, y) {
  return [view.x + (x - W / 2) / view.z, view.y + (y - H / 2) / view.z];
}
function countyAt(x, y) {
  ctx.save();
  ctx.resetTransform();
  const [px, py] = at(x, y);
  const id = paths.findIndex((p) => ctx.isPointInPath(p, px, py)) + 1;
  ctx.restore();
  return id;
}
function bound() {
  view.x = clamp(view.x, 0, D.width);
  view.y = clamp(view.y, 0, D.height);
  draw();
}
function zoom(factor, x = W / 2, y = H / 2 - lift(H)) {
  const [px, py] = at(x, y);
  view.z = clamp(
    view.z * factor,
    Math.min(view.z, compactFloor, fitScale(D.width, D.height)),
    6,
  );
  view.x = px - (x - W / 2) / view.z;
  view.y = py - (y - H / 2) / view.z;
  bound();
}
// A viewport-sized map works even where element fullscreen is unavailable.
let compactFloor = Infinity;
const expand = $("expand");
function setExpanded(active) {
  compactFloor = active ? Math.min(view.z, fitScale(D.width, D.height)) : Infinity;
  document.body.classList.toggle("expanded", active);
  expand.setAttribute("aria-pressed", String(active));
  expand.title = active ? "Exit full screen" : "Full screen";
  expand.setAttribute("aria-label", expand.title);
  $("tip").hidden = true;
  pointers.clear();
  resize();
}
expand.onclick = () => setExpanded(!document.body.classList.contains("expanded"));
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && document.body.classList.contains("expanded")) {
    setExpanded(false);
    expand.focus({ preventScroll: true });
  }
});
$("fit").onclick = fitView;
$("zoomIn").onclick = () => zoom(1.3);
$("zoomOut").onclick = () => zoom(1 / 1.3);
canvas.onwheel = (e) => {
  e.preventDefault();
  zoom(Math.exp(-e.deltaY * 0.0015), e.offsetX, e.offsetY);
};
canvas.onkeydown = (e) => {
  const move = {
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
  }[e.key];
  if (move) {
    e.preventDefault();
    view.x += (move[0] * 55) / view.z;
    view.y += (move[1] * 55) / view.z;
    bound();
  }
  if (["+", "="].includes(e.key)) zoom(1.3);
  if (e.key === "-") zoom(1 / 1.3);
};
canvas.onpointerdown = (e) => {
  canvas.setPointerCapture(e.pointerId);
  $("tip").hidden = true;
  moved = pointers.size > 0;
  pointers.set(e.pointerId, [e.offsetX, e.offsetY, e.offsetX, e.offsetY]);
};
canvas.onpointermove = (e) => {
  const [x, y] = [e.offsetX, e.offsetY],
    p = pointers.get(e.pointerId);
  if (!p) {
    if (reading || e.pointerType !== "mouse") return;
    const id = countyAt(x, y),
      tip = $("tip");
    tip.hidden = !id;
    if (id) {
      tip.textContent = M.zone(id);
      tip.style.left = clamp(x + 12, 4, W - 158) + "px";
      tip.style.top = Math.max(4, y - 40) + "px";
    }
    return;
  }
  if (Math.hypot(x - p[2], y - p[3]) > 5) moved = true;
  if (pointers.size === 2) {
    const other = Array.from(pointers.values()).find((q) => q !== p);
    zoom(
      Math.hypot(x - other[0], y - other[1]) /
        Math.max(1, Math.hypot(p[0] - other[0], p[1] - other[1])),
      (x + other[0]) / 2,
      (y + other[1]) / 2,
    );
  } else if (moved) {
    view.x -= (x - p[0]) / view.z;
    view.y -= (y - p[1]) / view.z;
    bound();
  }
  p[0] = x;
  p[1] = y;
};
canvas.onpointerleave = () => ($("tip").hidden = true);
canvas.onpointercancel = (e) => {
  pointers.delete(e.pointerId);
  moved = true;
};
canvas.onpointerup = (e) => {
  pointers.delete(e.pointerId);
  if (!moved && !reading) {
    const id = countyAt(e.offsetX, e.offsetY);
    if (id) selectCounty(id);
  }
};
new ResizeObserver(resize).observe(canvas);
resize();
refresh();
document.fonts.ready.then(draw);
if (query.get("view") === "transitions") $("flows").click();
if (query.get("view") === "context") $("context").click();
if (query.get("view") === "history") $("trace").click();
