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
const rasterW = D.width / 2,
  rasterH = D.height / 2;
async function load(year) {
  if (cache.has(year)) return cache.get(year);
  const image = new Image();
  image.src = "data/" + year + ".png";
  await image.decode();
  if (image.width !== rasterW || image.height !== rasterH)
    throw Error("Unexpected grid size");
  const layer = document.createElement("canvas");
  layer.width = rasterW;
  layer.height = rasterH;
  const c = layer.getContext("2d"),
    codes = new Uint8Array(rasterW * rasterH);
  c.drawImage(image, 0, 0);
  const buffer = c.getImageData(0, 0, rasterW, rasterH),
    p = buffer.data;
  for (let i = 0, j = 0; i < p.length; i += 4, j++) {
    const code = p[i],
      rgb = colors[code];
    codes[j] = lookup[code];
    p[i] = rgb >> 16;
    p[i + 1] = (rgb >> 8) & 255;
    p[i + 2] = rgb & 255;
  }
  c.putImageData(buffer, 0, 0);
  if (cache.size >= 3) cache.delete(cache.keys().next().value);
  const result = { layer, codes };
  cache.set(year, result);
  return result;
}
function difference(start, end, k) {
  const layer = document.createElement("canvas");
  layer.width = rasterW;
  layer.height = rasterH;
  const c = layer.getContext("2d"),
    buf = c.createImageData(rasterW, rasterH),
    p = buf.data;
  for (let i = 0, j = 0; i < p.length; i += 4, j++) {
    const before = start.codes[j] === k,
      after = end.codes[j] === k;
    const rgb =
      before && !after
        ? 0xff8b58
        : after && !before
          ? 0x9bf3a5
          : after
            ? 0x406359
            : 0x203935;
    p[i] = rgb >> 16;
    p[i + 1] = (rgb >> 8) & 255;
    p[i + 2] = rgb & 255;
    p[i + 3] = 255;
  }
  c.putImageData(buf, 0, 0);
  return layer;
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
async function updateMap() {
  const { mode, a, b, k } = state,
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
  $("loading").textContent = "Reading satellite data…";
  $("loading").hidden = false;
  try {
    const [start, end] = await Promise.all([
      mode === "cover" ? null : load(a),
      load(b),
    ]);
    if (seq !== version) return;
    frame = {
      mode,
      left: start?.layer,
      right: mode === "change" ? difference(start, end, k) : end.layer,
    };
    $("loading").hidden = true;
    draw();
  } catch (err) {
    if (seq === version) {
      frame = null;
      draw();
      $("loading").textContent = "Map unavailable. Reload to retry.";
      console.error(err);
    }
  }
}
function initialView() {
  view.x = 1510;
  view.y = 2890;
  view.z = Math.max(W / 2920, H / 2300);
  draw();
}
function fitView() {
  const [x, y, r, b] = state.id
    ? D.counties[state.id - 1].bounds
    : [0, 0, D.width, D.height];
  view.z = Math.min((W - 55) / (r - x), (H - 245) / (b - y)) * 0.95;
  view.x = (x + r) / 2;
  view.y = (y + b) / 2 + 57 / view.z;
  draw();
}
function resize() {
  W = canvas.clientWidth;
  H = canvas.clientHeight;
  dpr = Math.min(2, devicePixelRatio || 1);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  positionSlider();
  if (reading) centerNote();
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
  ctx.drawImage(frame.right, 0, 0, D.width, D.height);
  if (frame.mode === "split") {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, (W * state.split - ox) / z, D.height);
    ctx.clip();
    ctx.drawImage(frame.left, 0, 0, D.width, D.height);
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
function zoom(factor, x = W / 2, y = H / 2) {
  const [px, py] = at(x, y);
  view.z = clamp(
    view.z * factor,
    Math.min(W / D.width, (H - 245) / D.height) * 0.9,
    6,
  );
  view.x = px - (x - W / 2) / view.z;
  view.y = py - (y - H / 2) / view.z;
  bound();
}
$("fit").onclick = fitView;
$("zoomIn").onclick = () => zoom(1.5);
$("zoomOut").onclick = () => zoom(1 / 1.5);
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
  if (["+", "="].includes(e.key)) zoom(1.5);
  if (e.key === "-") zoom(1 / 1.5);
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
