"use strict";
const D = window.ATLAS,
  M = createModel(D),
  $ = (id) => document.getElementById(id);
const fmt = (n) => Math.round(n).toLocaleString("en-US"),
  compact = (n) =>
    new Intl.NumberFormat("en-US", {
      notation: "compact",
      maximumFractionDigits: 2,
    }).format(n);
const signed = (n) => (n > 0 ? "+" : n < 0 ? "−" : "") + fmt(Math.abs(n));
const icons = {
  rank: "M3 20V11h4v9zM10 20V4h4v16zM17 20V8h4v12z",
  info: "M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18M12 11v5m0-9v.5",
  download: "M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5",
  layers: "m2 8 10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5",
  split: "M10 4H3v16h7M14 4h7v16h-7M12 2v20",
  change: "M3 8h17l-5-5m6 13H4l5 5",
  fit: "M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6",
  down: "m5 9 7 7 7-7",
  reset: "M4 10a8 8 0 1 1 2 8M4 4v6h6",
  arrow: "M3 12h18m-7-7 7 7-7 7",
  tree: "M12 2 5 12h3l-5 6h18l-5-6h3zM12 18v4",
  building:
    "M3 21V8h8v13M11 21V3h9v18M6 12h1m-1 4h1m8-9h1m-1 5h1m-1 5h1M2 21h20",
  water: "M12 2C10 6 5 11 5 14a7 7 0 1 0 14 0c0-3-5-8-7-12zM9 14q0 2 2 3",
  play: "M7 4v16l13-8z",
  pause: "M7 5h3v14H7zM14 5h3v14h-3z",
};
const icon = (k) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24" fill="${["play", "pause"].includes(k) ? "currentColor" : "none"}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[k]}"/></svg>`;
document
  .querySelectorAll("[data-i]")
  .forEach((el) => (el.innerHTML = icon(el.dataset.i)));
const themes = [
  ["tree", "#27704b", "#e2f0df"],
  ["building", "#a74b2e", "#fae8da"],
  ["water", "#18678c", "#dceef6"],
];
const state = { a: 1985, b: 2025, id: 0, k: 0, mode: "cover", split: 0.5 };
const query = new URLSearchParams(location.search);
for (const key of ["a", "b"])
  if (M.allYears.includes(+query.get(key))) state[key] = +query.get(key);
if (state.a > state.b || (state.a === state.b && state.a !== 1985)) {
  state.a = 1985;
  state.b = 2025;
}
const ix = D.counties.findIndex((c) => c.fips === query.get("county"));
state.id = ix + 1;
if (["cover", "split", "change"].includes(query.get("mode")))
  state.mode = query.get("mode");
if ([0, 1, 2].includes(+query.get("k"))) state.k = +query.get("k");
function options(arr, v) {
  return arr
    .map((n) => `<option ${v === n ? "selected" : ""}>${n}</option>`)
    .join("");
}
$("county").innerHTML = Array.from(
  { length: 33 },
  (_, id) => `<option value="${id}">${M.zone(id)}</option>`,
).join("");
function period() {
  return state.a === state.b ? String(state.b) : state.a + " – " + state.b;
}
function stats(k, id = state.id) {
  return M.summary(state.a, state.b, id, k);
}
function trend() {
  const { a, b, id, k } = state;
  const color = themes[k][1],
    v = Array.from({ length: b - a + 1 }, (_, i) => M.value(a + i, id, k));
  const lo = Math.min(...v),
    hi = Math.max(...v),
    span = hi - lo || 1;
  const x = (i) => 57 + (245 * i) / (b - a),
    y = (n) => 93 - ((n - lo) / span) * 80;
  const points = v.map((n, i) => x(i) + "," + y(n)).join(" ");
  $("chartTitle").textContent = M.names[k] + " area";
  $("chart").innerHTML =
    `<svg viewBox="0 0 310 121" role="img" aria-label="Annual ${M.names[k]} area from ${fmt(v[0])} to ${fmt(v.at(-1))} acres"><defs><linearGradient id="fill" x2="0" y2="1"><stop stop-color="${color}" stop-opacity=".25"/><stop offset="1" stop-color="${color}" stop-opacity=".02"/></linearGradient></defs>
 ${Array.from(new Set([lo, (hi + lo) / 2, hi])).map((n) => `<path d="M57 ${y(n)}H302" stroke="#ccd6cb" stroke-dasharray="3 3"/><text x="49" text-anchor="end" y="${y(n) + 3}">${compact(n)}</text>`).join("")}
 <polygon points="57,96 ${points} 302,96" fill="url(#fill)"/><polyline points="${points}" stroke="${color}" stroke-width="2" stroke-linejoin="round" fill="none"/>
 ${(b-a === 1 ? [0, 1] : [0, Math.floor((b - a) / 2), b - a]).map((i) => `<text x="${x(i)}" text-anchor="${i === 0 ? "start" : i === b - a ? "end" : "middle"}" y="115">${a + i}</text>`).join("")}
 <circle cx="302" cy="${y(v.at(-1))}" r="4" fill="${color}" stroke="white"/><path id="cursor" stroke="${color}"/></svg><output hidden></output>`;
  const output = $("chart").querySelector("output");
  $("chart").onpointermove = (e) => {
    const box = $("chart").getBoundingClientRect(),
      f = Math.max(
        0,
        Math.min(1, (((e.clientX - box.left) * 310) / box.width - 57) / 245),
      ),
      i = Math.round(f * (b - a));
    output.hidden = false;
    output.style.left = f > 0.5 ? "12%" : "52%";
    output.textContent = a + i + " · " + fmt(v[i]) + " ac";
    $("cursor").setAttribute("d", `M${x(i)} 6V97`);
  };
  $("chart").onpointerleave = () => {
    output.hidden = true;
    $("cursor").removeAttribute("d");
  };
  const s = stats(k);
  $("changes").innerHTML = [
    ["Lost", s.lost],
    ["Gained", s.gained],
  ]
    .map(
      ([label, n]) =>
        `<div><span>${label} · acres</span><strong>${fmt(n)}</strong></div>`,
    )
    .join("");
}
$("ticks").innerHTML = M.years
  .map((y) => `<button aria-label="Show ${y}">${y}</button>`)
  .join("");
function refresh() {
  const { a, b, k, id, mode } = state;
  $("county").value = id;
  $("area").textContent =
    (id ? "Texas · FIPS " + D.counties[id - 1].fips : "32 counties") +
    "  ·  " +
    fmt(M.sum(D.annual[a][id]) * M.acres) +
    " acres";
  const single = a === b;
  const pair = a + "-" + b;
  $("start").innerHTML = options(M.allYears.filter(y => y < b || y === 1985), a);
  $("end").innerHTML = options(M.allYears.filter(y => y > a || (y === 1985 && a === 1985)), b);
  $("start").disabled = single;
  $("scrub").value = b;
  $("metricLabel").textContent = single ? "Land cover" : "Net change";
  document.querySelector(".period").textContent = period();
  for (const el of $("ticks").children) {
    const year = +el.textContent;
    el.classList.toggle("active", year >= a && year <= b);
    el.classList.toggle("edge", year === a || year === b);
    el.setAttribute("aria-pressed", String(year === b));
  }
  for (const key of ["a", "b"])
    $("timeline").style.setProperty("--" + key, (state[key] - 1985) * 2.5 + "%");
  $("metrics").innerHTML = themes
    .map(([i, c, w], j) => {
      const s = stats(j);
      const amount = single ? fmt(s.to) : signed(s.delta);
      const percent = single ? 100 * s.to / (M.sum(D.annual[b][id]) * M.acres) : s.percent;
      const badge = percent === null ? "—" : (!single && percent > 0 ? "+" : "") +
        percent.toFixed(percent && Math.abs(percent) < 0.1 ? 2 : 1) + "%";
      return `<button data-k="${j}" aria-pressed="${k === j}" class="${k === j ? "selected" : ""}" style="--accent:${c};--wash:${w}"><i>${icon(i)}</i><span>${M.names[j]}<strong>${amount} <small>ac</small></strong></span><em>${badge}</em></button>`;
    })
    .join("");
  document.querySelector(".trend").hidden = single;
  $("flows").hidden = single;
  $("context").hidden = !window.CONTEXT.pairs[pair];
  $("trace").hidden = k !== 0 || !FOREST_HISTORY[pair];
  if (!single) trend();
  const flows = single ? [] : M.transfers(a, b, id);
  const focal = flows.find((r) => r.from === 0 && r.to === 1);
  const gained = stats(1).gained;
  const water = flows.find((r) => r.to === 2);
  $("insight").textContent =
    k === 2
      ? water?.area
        ? fmt(water.area) +
          " acres mapped as " +
          M.names[water.from].toLowerCase() +
          " in " +
          a +
          " were open water in " +
          b +
          "."
        : "No new open water was detected."
      : gained
        ? fmt(focal?.area ?? 0) +
          " acres went from forest to developed land, accounting for " +
          ((100 * (focal?.area ?? 0)) / gained).toFixed(1) +
          "% of newly developed area."
        : "No new developed area was detected.";
  if (single) {
    $("insight").textContent = "1985 is the first annual map. Move the timeline forward to measure change.";
  } else if (k === 0 && !FOREST_HISTORY[pair]) {
    const forest = stats(0);
    $("insight").textContent = fmt(forest.lost) + " acres mapped as forest in " + a +
      " were outside that class in " + b + ". Another " + fmt(forest.gained) +
      " acres changed to forest.";
  } else if (k === 0) {
    const back = FOREST_HISTORY[a + "-" + b].returned[id];
    $("insight").textContent = fmt(back * M.acres) + " acres mapped as forest in " + a + " left the forest class for at least two consecutive years and mapped as forest again in both " + (b-1) + " and " + b + ".";
  }
  if (D.counties[id - 1]?.fips === "48361")
    $("insight").textContent +=
      " Orange County includes more open water in the Census boundary than in the MRLC county summary.";
  document.querySelectorAll("[data-mode]").forEach((el) => {
    const active = el.dataset.mode === (single ? "cover" : mode);
    el.disabled = single && el.dataset.mode !== "cover";
    el.classList.toggle("on", active);
    el.setAttribute("aria-pressed", active);
  });
  if (location.protocol.startsWith("http"))
    history.replaceState(
      null,
      "",
      "?" +
        new URLSearchParams({
          a,
          b,
          k,
          mode,
          ...(id ? { county: D.counties[id - 1].fips } : {}),
        }),
    );
  return updateMap();
}
// Wait until each observation is ready. A paused or superseded run must
// never restart when a slow download completes.
let playback, scrubTimer;
function stop() {
  clearTimeout(scrubTimer);
  clearTimeout(playback?.timer);
  playback = null;
  $("play").innerHTML = "<i>" + icon("play") + "</i>";
  $("play").setAttribute("aria-label", "Play through years");
}
stop();
$("play").onclick = () => {
  if (playback) return stop();
  clearTimeout(scrubTimer);
  const run = {};
  playback = run;
  $("play").innerHTML = "<i>" + icon("pause") + "</i>";
  $("play").setAttribute("aria-label", "Pause");
  async function advance(year, prepared) {
    // Keep the current labels and numbers until the next map is decoded.
    await prepared;
    if (run !== playback) return;
    state.b = year;
    const ready = await refresh();
    if (run !== playback) return;
    if (!ready || year === 2025) return stop();
    const next = prepareYear(year + 1);
    run.timer = setTimeout(() => advance(year + 1, next), 850);
  }
  const first = state.b < 2025 ? state.b + 1 : state.a === 1985 ? 1985 : state.a + 1;
  advance(first, prepareYear(first));
};
for (const [key, id] of [
  ["a", "start"],
  ["b", "end"],
])
  $(id).onchange = (e) => {
    stop();
    state[key] = +e.target.value;
    refresh();
  };
// Keep dragging responsive and avoid fetching every year crossed by a quick swipe.
function showYear(year) {
  stop();
  if (year <= state.a) state.a = 1985;
  state.b = year;
  refresh();
}
$("scrub").onpointerdown = stop;
$("scrub").oninput = (event) => {
  stop();
  const year = +event.target.value;
  $("timeline").style.setProperty("--b", (year - 1985) * 2.5 + "%");
  scrubTimer = setTimeout(() => showYear(year), 85);
};
$("scrub").onchange = (event) => {
  clearTimeout(scrubTimer);
  if (+event.target.value !== state.b) showYear(+event.target.value);
};
$("ticks").onclick = (e) => {
  if (e.target.tagName === "BUTTON") showYear(+e.target.textContent);
};
$("metrics").onclick = (e) => {
  const btn = e.target.closest("button");
  if (btn) {
    stop();
    state.k = +btn.dataset.k;
    refresh();
    $("metrics").children[state.k].focus({ preventScroll: true });
  }
};
$("modes").onclick = (e) => {
  const btn = e.target.closest("button");
  if (btn) {
    stop();
    state.mode = btn.dataset.mode;
    refresh();
  }
};
function selectCounty(id) {
  stop();
  state.id = id;
  fitView();
  refresh();
}
$("county").onchange = (e) => selectCounty(+e.target.value);
$("reset").onclick = () => {
  stop();
  Object.assign(state, {
    a: 1985,
    b: 2025,
    k: 0,
    id: 0,
    mode: "cover",
    split: 0.5,
  });
  initialView();
  refresh();
};
function dialog(content) {
  stop();
  $("body").innerHTML = content;
  $("modal").showModal();
  $("modal").scrollTop = 0;
}
$("close").onclick = () => $("modal").close();
$("about").onclick = () =>
  dialog(`<h2>How Pinewatch measures change</h2>
<p>Compare Landsat-derived land cover across a fixed selection of 32 East Texas counties. Choose a county or tap the map. The map also shows nearby land for context. Only the selected study area contributes to the figures.</p>
<h3>Reading the map</h3><p>Land cover shows the end year. Compare reveals both years with a draggable divider. Change highlights where the selected category appeared or disappeared. Select a metric to change the focus. Drag the timeline or tap a year to set the end year. Choose the starting year in From. Moving to or before the starting year resets From to 1985.</p>
<h3>What counts as forest?</h3><p>USGS Annual NLCD classes 41, 42 and 43 include deciduous, evergreen and mixed forest. Woody and emergent wetlands (90, 95) are separate. Developed land includes open space through high intensity (21–24). Water is open water (11). Open land includes shrubland, grassland, pasture and hay, crops and barren land. Explore land transitions shows these types separately.</p>
<h3>Area estimates</h3><p>We sampled the 30 m land-cover product on a common 90 m Albers equal-area grid (EPSG:5070) and assigned each sample by its center to 2023 Census county boundaries. Each sample represents 8,100 m², about 2 acres. Figures are rounded estimates. The atlas shows annual maps from 1985 through 2025 at up to 90 m detail. Forest history and road proximity are available when both years are five-year marks.</p>
<h3>Cross-checking the estimates</h3><p>Across 31 counties with comparable boundaries, mean absolute differences from MRLC annual county summaries were under 0.06 percentage points for each category. Orange County uses the full Census footprint here (983 km² versus 905 km² in MRLC summaries). Most of the difference is open water. This affects county and regional totals.</p>
<h3>Interpreting change</h3><p>Loss and gain compare endpoints. Harvest, regrowth, drought and classification error can all affect results. A forest loss does not establish permanent deforestation, and water area does not measure volume. Intermediate reversals are absent from transition totals. The percentage uses starting area as its denominator.</p>
<p><a href="https://www.mrlc.gov/viewer/" target="_blank" rel="noopener">MRLC viewer ↗</a> &nbsp; <a href="https://www.usgs.gov/centers/eros/science/annual-nlcd-data-access" target="_blank" rel="noopener">USGS Annual NLCD ↗</a> &nbsp; <a href="https://www.census.gov/geographies/mapping-files/time-series/geo/cartographic-boundary.2023.html" target="_blank" rel="noopener">Census ↗</a></p>`);
$("flows").onclick = () => {
  const { a, b, id } = state;
  if (a === b) return;
  const rows = M.detailedTransfers(a, b, id);
  const total = M.sum(rows.map((r) => r.area));
  const area = M.sum(D.annual[a][id]) * M.acres;
  const share = (n) => (n < 0.05 && n > 0 ? "&lt;0.1%" : n.toFixed(1) + "%");
  const list = rows
    .map(({ from, to, area }) => {
      const pct = (100 * area) / total;
      return `<li>
      <div class="route"><span>${M.detailNames[from]}</span><span class="direction" aria-label="to">→</span><span>${M.detailNames[to]}</span></div>
      <strong>${fmt(area)} ac</strong>
      <div class="track"><div style="width:${pct}%"></div></div>
      <span class="fraction">${share(pct)}</span>
    </li>`;
    })
    .join("");
  dialog(`<section class="transitions">
    <h2>${M.zone(id)}</h2>
    <div class="dates">${a} → ${b}</div>
    <p><strong>${fmt(total)} acres</strong> changed land cover. That’s ${share((100 * total) / area)} of the ${id ? "county" : "study area"}.</p>
    <div class="flowHeading"><span>${a} → ${b}</span><span>Share of changed acres</span></div>
    <ol>${list}</ol>
    <p class="footnote">The map groups shrubland, grassland, pasture and hay, cropland, and barren land as open land. This list names each type. Changes within a map group are excluded. Acreages are rounded.</p>
  </section>`);
};
$("rank").onclick = () => {
  const single = state.a === state.b;
  const subtitle = single ? "Area in acres" : "Net change in acres";
  const header = single ? "" : `<th>${state.b}</th><th>Change</th>`;
  dialog(
    `<h2>County rankings</h2><p>${subtitle} · ${period()}</p><select aria-label="Rank by metric" id="ranking">${options(M.names.slice(0, 3), M.names[state.k])}</select><select aria-label="Sort direction" id="direction"><option>${single ? "Smallest first" : "Largest decline first"}</option><option>${single ? "Largest first" : "Largest gain first"}</option></select><table><thead><tr><th>County</th><th>${state.a}</th>${header}</tr></thead><tbody id="rows"></tbody></table>`,
  );
  $("direction").selectedIndex = single || state.k === 1 ? 1 : 0;
  function render() {
    const k = $("ranking").selectedIndex;
    $("rows").innerHTML = D.counties
      .map((c, i) => ({ ...stats(k, i + 1), id: i + 1, name: c.name }))
      .sort(
        (a, b) => (single ? a.from - b.from : a.delta - b.delta) * ($("direction").selectedIndex ? -1 : 1),
      )
      .map(
        (r) =>
          `<tr><td><button data-id="${r.id}">${r.name}</button></td><td>${fmt(r.from)}</td>${single ? "" : `<td>${fmt(r.to)}</td><td>${signed(r.delta)}</td>`}</tr>`,
      )
      .join("");
  }
  $("ranking").onchange = $("direction").onchange = render;
  render();
  $("rows").onclick = (e) => {
    if (e.target.dataset.id) {
      state.k = $("ranking").selectedIndex;
      $("modal").close();
      selectCounty(+e.target.dataset.id);
    }
  };
};
$("export").onclick = () => {
  const rows = [
    "area,fips,year,forest_acres,developed_acres,water_acres,wetlands_acres,open_land_acres",
  ];
  for (let y = state.a; y <= state.b; y++)
    D.annual[y].forEach((r, i) => {
      if (!state.id || i === state.id)
        rows.push(
          [
            M.zone(i),
            D.counties[i - 1]?.fips || "",
            y,
            ...r.map((n) => (n * M.acres).toFixed(2)),
          ].join(","),
        );
    });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([rows.join("\r\n")], { type: "text/csv" }),
  );
  a.download =
    "pinewatch-" +
    (D.counties[state.id - 1]?.fips || "region") +
    "-" +
    state.a +
    "-" +
    state.b +
    ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
};

// Only show the extra detail when requested. Both denominators are explicit.
$("context").onclick = () => {
  const {a,b,id} = state;
  const {mix,pairs} = window.CONTEXT;
  const change = pairs[a+"-"+b];
  if (!change) return;
  const gain = stats(1).gained;
  const pct = (n,total) => total ? (100*n/total).toFixed(1)+"%" : "—";
  const forest = y => D.annual[y][id][0];
  const share = (y,i) => pct(mix[y][i][id],forest(y));
  const county = M.sum(D.annual[b][id]);
  const near = change.near[id]*M.acres;
  const evergreen = change.evergreen[id]*M.acres;
  const types = ["Evergreen","Deciduous","Mixed"];
  const rows = types.map((name,i) => {
    const delta = (mix[b][i][id]-mix[a][i][id])*M.acres;
    return `<tr><th scope="row">${name}</th><td>${share(a,i)}</td><td>${share(b,i)}</td><td>${signed(delta)}</td></tr>`;
  }).join("");
  dialog(`<section class="composition"><h2>${M.zone(id)}</h2>
    <div class="dates">${a} → ${b}</div>
    <h3>What made up the forest?</h3>
    <p>In ${b}, evergreen forest covered <b>${pct(mix[b][0][id],county)} of the ${id?"county":"study area"}</b> and accounted for <b>${share(b,0)} of its forest</b>.</p>
    <table><thead><tr><th>Forest mix</th><th>${a}</th><th>${b}</th><th>Δ acres</th></tr></thead><tbody>${rows}</tbody></table>
    <p class="note">Evergreen includes pines and other evergreen trees. These satellite classes cannot identify individual species. A shift between forest types can change these acreages even where forest remains.</p>
    <h3>Where did development spread?</h3>
    ${gain ? `<p>Of the <b>${fmt(gain)} newly developed acres</b>, ${fmt(evergreen)} were evergreen forest in ${a}.</p>
    <div class="roadStat"><strong>${pct(near,gain)}</strong> <span>of new development was within 500 m of a road mapped in ${a}.</span></div>` : "<p>No newly developed acres were detected.</p>"}
    <p class="note">Newly developed acres count gains before subtracting losses. Distance uses straight lines to sampled <a href="https://www.mrlc.gov/data/type/impervious-descriptor" target="_blank" rel="noopener">USGS road pixels</a>. The 90 m grid can miss narrow roads. Proximity alone cannot establish access or explain why development occurred.</p></section>`);
};

$("trace").onclick = () => {
  const {a,b,id} = state;
  if (!FOREST_HISTORY[a+"-"+b]) return;
  const r = Object.fromEntries(Object.entries(FOREST_HISTORY[a+"-"+b]).map(([key,values])=>[key, values[id]]));
  const acres = n => fmt(n*M.acres);
  const share = (v,n=r.departed) => n ? (100*v/n).toFixed(1)+"%" : "—";
  const outcomes = [
    ["Forest in both final years",r.returned,"#27704b"],
    ["Newly back in "+b+"¹",r.recent,"#98b773"],
    ["Open land",r.openLand,"#bba864"],
    ["Developed",r.developed,"#b8603f"],
    ["Water or wetlands",r.wetOrWater,"#337d95"],
  ];
  const bars = outcomes.map(([,n,c])=>`<span style="background:${c};flex:${n}"></span>`).join("");
  const rows = outcomes.map(([label,n,c])=>`<tr><td><i style="background:${c}"></i>${label}</td><td>${acres(n)}</td><td>${share(n)}</td></tr>`).join("");
  const comparison = r.eligible ? D.counties.map((county,i)=>{
    const data = FOREST_HISTORY[a+"-"+b];
    const n = data.eligible[i+1], back = data.tenBack[i+1];
    return {name:county.name,n,back,rate:n ? back/n : -1,id:i+1};
  }).filter(c=>c.n).sort((x,y)=>y.rate-x.rate).map(c=>
    `<tr class="${id===c.id?"selectedCounty":""}"><td>${c.name}</td><td>${acres(c.n)}</td><td>${acres(c.back)}</td><td>${share(c.back,c.n)}</td></tr>`
  ).join("") : "";
  const directory = comparison ? `<details><summary>Compare ten-year returns by county</summary>
    <p>Eligible acres had at least ten years of observations after the first qualifying loss. Back means forest in years nine and ten.</p>
    <table><thead><tr><th>County</th><th>Eligible ac</th><th>Back ac</th><th>Back %</th></tr></thead><tbody>${comparison}</tbody></table></details>` : "";
  const ten = r.eligible ? `<h3>Ten years after loss</h3>
    <p>Of ${acres(r.eligible)} acres first lost by ${b-10}, <b>${share(r.tenBack,r.eligible)}</b> mapped as forest in both years nine and ten after loss. Later losses have less follow-up and are excluded.</p>` :
    '<p class="note">Choose a period of at least 15 years for the ten-year follow-up.</p>';
  dialog(`<section class="composition history">
    <div class="dates">${M.zone(id)} · ${a} → ${b}</div>
    <h2>Did the forest come back?</h2>
    <p>Of land mapped as forest in ${a}, <b>${acres(r.departed)} acres</b> spent at least two consecutive years outside the forest class.</p>
    <div class="roadStat"><strong>${share(r.returned)}</strong><span>of those acres were forest again in both ${b-1} and ${b}.</span></div>
    <div class="segments" aria-hidden="true">${bars}</div>
    <table><thead><tr><th>Cover in ${b}</th><th>Acres</th><th>Share</th></tr></thead><tbody>${rows}</tbody></table>
    <p class="note">¹ Forest in ${b} but absent in ${b-1}. Each location counts once, even if it changed repeatedly.</p>
    ${ten}
    ${directory}
    <details><summary>How much does the definition matter?</summary>
    <p>Requiring longer absences filters out brief changes. Here’s how the same final two-year return test compares.</p>
    <table><thead><tr><th>Minimum absence</th><th>Acres</th><th>Back</th></tr></thead><tbody>
    <tr><td>1 year</td><td>${acres(r.departed+r.single)}</td><td>${share(r.returned+r.singleBack,r.departed+r.single)}</td></tr>
    <tr><td>2 years</td><td>${acres(r.departed)}</td><td>${share(r.returned)}</td></tr>
    <tr><td>3 years</td><td>${acres(r.strict)}</td><td>${share(r.strictBack,r.strict)}</td></tr>
    </tbody></table></details>
    <p class="note">Annual USGS satellite classifications track cover at the same sample locations. They cannot tell us whether a change was logging, storm damage or classification error, or whether the original ecosystem recovered.</p>
  </section>`);
};
