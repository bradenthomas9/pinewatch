// This lens is independent of the statistical date controls. Closing it
// restores the original comparison, county and map extent.
const plateSource =
  "https://www2.census.gov/library/publications/decennial/1880/vol-09-forests/1880v9-10.pdf#page=23";
const fieldNotes = [
  [
    "neches",
    "Caddo Mounds",
    "850–1300",
    "The high ground",
    1033,
    2645,
    "Cherokee",
    "Above the Neches floodplain, the Hasinai Caddo built three earthen mounds. For centuries, people came here to trade and gather. The river carried people and goods long before it marked a county line.",
    "In 2024 the Caddo Nation and the Texas Historical Commission reopened the site with a rebuilt grass house.",
    "Texas Historical Commission",
    "https://thc.texas.gov/state-historic-sites/caddo-mounds/plan-your-visit-caddo-mounds",
  ],
  [
    "crossroads",
    "Nacogdoches",
    "1779",
    "A house at the crossroads",
    1564,
    2713,
    "Nacogdoches",
    "Near the meeting of the Old San Antonio Road and La Calle del Norte, Antonio Gil Ybarbo built a stone trading house. Under Spanish rule, the same building served merchants and civil officials.",
    "The building came to be called the Old Stone Fort. Its first business was trade.",
    "Handbook of Texas",
    "https://www.tshaonline.org/handbook/entries/old-stone-fort",
  ],
  [
    "sabine",
    "Sabine River",
    "1819–1836",
    "A border in dispute",
    2562,
    3374,
    "Newton",
    "Spain and the United States chose the Sabine as part of their boundary in 1819. After Mexico won independence in 1821, even the names of the rivers came into dispute.",
    "The United States argued that the Neches and Sabine had been confused. In 1836 the Republic of Texas claimed the treaty line along the Sabine.",
    "Handbook of Texas",
    "https://www.tshaonline.org/handbook/entries/sabine-river",
  ],
  [
    "pines",
    "Boykin Springs",
    "1881 · 1992",
    "Where the longleaf stood",
    1980,
    3374,
    "Jasper",
    "On Charles Sargent’s 1881 timber map, the dark patch between the Neches and Sabine marks longleaf pine. Look for the lighter, speckled belts of pine and hardwoods farther north.",
    "A 1992 Forest Service record describes old-growth longleaf pine at Boykin Springs, with little bluestem grass beneath it. Fire helped keep the woods open.",
    "U.S. Forest Service · Boykin Springs",
    "https://www.fs.usda.gov/sites/nfs/files/r08/texas/publication/FEIS%20%28Appendix%20F%2C%20Page%2016%20thru%20End%29.pdf#page=16",
  ],
  [
    "rail",
    "Diboll",
    "1894",
    "A mill beside the tracks",
    1460,
    3234,
    "Angelina",
    "In June 1894 a new sawmill in Diboll began cutting pine and hardwood. The timber came from a strip of land along the Neches that stretched 55 miles.",
    "The railroad carried the lumber out. Some of it stayed in town, in houses the company rented to mill workers.",
    "Handbook of Texas · Temple Industries",
    "https://www.tshaonline.org/handbook/entries/temple-industries",
  ],
  [
    "river",
    "Sam Rayburn",
    "1965",
    "A river under the lake",
    1967,
    3238,
    "Angelina",
    "Drag the brass line across the old pine belt. The branching blue water on the modern map follows valleys that once drained into the Angelina River.",
    "In March 1965 the Army Corps of Engineers began holding back the river. The reservoir reached its first conservation pool level the following year.",
    "U.S. Army Corps of Engineers",
    "https://www.swf-wc.usace.army.mil/samray/Information/History/History.shtml",
  ],
  [
    "thicket",
    "Big Thicket",
    "Today",
    "Under the cypress",
    1908,
    4116,
    "Hardin",
    "On the Kirby Nature Trail, the path drops into a slough of bald cypress. The little wooden knees rising through the water belong to the trees.",
    "A black bear’s woods can include both dry ridges and flooded bottoms. Mature hardwoods supply acorns and other food. On the lasting woods map, look for the blue-green bands of woody wetland along the creeks.",
    "National Park Service · Kirby Nature Trail",
    "https://www.nps.gov/places/kirby-nature-trail.htm",
  ],
];
let stopIndex = 3,
  era = "swipe",
  savedView;
const plateImage = new Image(),
  woodsImage = new Image();
const selectedNote = () => fieldNotes[stopIndex];
$("place").innerHTML = fieldNotes
  .map(
    ([key, name], i) => `<option value="${key}">0${i + 1}  ·  ${name}</option>`,
  )
  .join("");
function centerNote() {
  const [, , , , x, y] = selectedNote();
  view.x = x;
  view.z = Math.max(W / 1770, H / 1440);
  view.y = y + (H * 0.1) / view.z;
  draw();
}
function drawNote(ox, oy, z, taken) {
  const [, , , , x, y] = selectedNote(),
    px = ox + x * z,
    py = oy + y * z;
  ctx.beginPath();
  ctx.arc(px, py, 7, 0, Math.PI * 2);
  ctx.fillStyle = "#edb763";
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#173b32";
  ctx.stroke();
  taken.push([px - 12, py, 24]);
}
function showPage() {
  const [key, name, date, title, , , county, first, second, source, url] =
    selectedNote();
  const i = D.counties.findIndex((c) => c.name === county) + 1;
  const forest = fmt(WOODS.forest[i] * M.acres),
    wet = fmt(WOODS.wet[i] * M.acres);
  $("place").value = key;
  $("notebook").innerHTML =
    `<div class="overline">Field notes · 0${stopIndex + 1} / 07<button id="backAtlas">Back to map ×</button></div>
    <div class="folio">${date} &nbsp; / &nbsp; ${name}</div>
    <h2>${title}</h2>
    ${key === "thicket" ? '<figure><img alt="Cypress trees reflected in a slough in the Big Thicket" src="data/slough.webp"><figcaption>Kirby Nature Trail · NPS / Scott Sharaga</figcaption></figure>' : ""}
    <p>${first}</p><p>${second}</p>
    <a href="${url}" target="_blank" rel="noopener">${source} ↗</a>
    ${key === "thicket" ? '<a href="https://tpwd.texas.gov/publications/pwdpubs/media/pwd_pl_w7000_1046.pdf#page=13" target="_blank" rel="noopener">Texas Parks & Wildlife · Black bears ↗</a>' : ""}
    <section class="memory"><div class="overline">${county} County · 1985–2025</div>
    <p><b>${forest} acres</b> mapped as forest in all 41 years. Another <b>${wet} acres</b> mapped as woody wetland every year.</p>
    <p class="caveat">A young stand in 1985 could still be green on this map. Only field evidence can establish old growth.</p>
    <button id="openCounty">Explore ${county} County →</button></section>
    <details><summary>Reading the 1881 map</summary><p>Sargent mapped timber for the lumber industry. Dark shading shows longleaf pine. Two lighter patterns show pine mixed with oak and other hardwoods. The legend also marks areas where commercial pine had been cut. The shading does not establish tree age.</p><p>Modern names and the gold dot orient you. The old survey is aligned approximately by its printed grid. Compare regions, not property lines. The satellite record starts in 1985.</p>
    <a href="${plateSource}" target="_blank" rel="noopener">Original Census plate and key ↗</a></details>
    <footer>Inspired by <cite>Land of Bears and Honey</cite><br>Joe C. Truett &amp; Daniel W. Lay</footer>`;
  $("notebook").scrollTop = 0;
  $("backAtlas").onclick = leaveNotes;
  $("openCounty").onclick = () => {
    leaveNotes();
    state.k = 0;
    state.mode = "cover";
    state.a = 1985;
    state.b = 2025;
    selectCounty(i);
    window.scrollTo(0, 0);
  };
}
async function setEra(next) {
  era = next;
  const token = ++version;
  history.replaceState(
    null,
    "",
    "?view=notes&place=" + selectedNote()[0] + "&era=" + era,
  );
  const split = era === "swipe",
    woods = era === "woods";
  document
    .querySelectorAll("[data-era]")
    .forEach((el) => el.setAttribute("aria-pressed", el.dataset.era === era));
  swipe.hidden = !split;
  swipe.firstElementChild.textContent = "1881";
  swipe.children[2].textContent = "2025";
  positionSlider();
  $("legend").innerHTML = woods
    ? '<strong>1985–2025</strong><span><b style="background:#508b61"></b>Forest</span><span><b style="background:#29a9b3"></b>Woody wetland</span>'
    : split
      ? "1881 pine survey &nbsp; / &nbsp; 2025 land cover"
      : "1881 · C. S. Sargent · Pine distribution";
  $("loading").textContent = "Opening map…";
  $("loading").hidden = false;
  try {
    const img = woods ? woodsImage : plateImage;
    if (!img.src) img.src = woods ? "data/woods.png" : "data/sargent.jpg";
    const [, modern] = await Promise.all([
      img.decode(),
      split ? load(2025) : null,
    ]);
    if (token !== version) return;
    frame = {
      mode: split ? "split" : "cover",
      left: img,
      right: split ? modern.layer : img,
    };
    $("loading").hidden = true;
    draw();
  } catch (e) {
    if (token === version) {
      frame = null;
      draw();
      $("loading").textContent = "Map unavailable. Choose another view.";
    }
  }
}
function turnPage(index, layer) {
  stopIndex = (index + fieldNotes.length) % fieldNotes.length;
  state.split = 0.58;
  showPage();
  centerNote();
  setEra(layer || (selectedNote()[0] === "thicket" ? "woods" : "swipe"));
}
function enterNotes() {
  stop();
  savedView = { ...view, split: state.split };
  reading = true;
  document.body.classList.add("reading");
  $("field").textContent = "Atlas";
  $("fit").setAttribute("aria-label", "Return to this place");
  $("fit").onclick = centerNote;
  const i = fieldNotes.findIndex((n) => n[0] === query.get("place"));
  turnPage(
    i < 0 ? 3 : i,
    ["plate", "swipe", "woods"].includes(query.get("era"))
      ? query.get("era")
      : null,
  );
  window.scrollTo(0, 0);
}
function leaveNotes() {
  reading = false;
  document.body.classList.remove("reading");
  $("field").textContent = "Field notes";
  $("fit").onclick = fitView;
  $("fit").setAttribute("aria-label", "Fit selected area");
  state.split = savedView.split;
  Object.assign(view, { x: savedView.x, y: savedView.y, z: savedView.z });
  refresh();
  window.scrollTo(0, 0);
}
$("field").onclick = () => (reading ? leaveNotes() : enterNotes());
$("nextNote").onclick = () => turnPage(stopIndex + 1);
$("prevNote").onclick = () => turnPage(stopIndex - 1);
$("place").onchange = (e) => turnPage(e.target.selectedIndex);
$("eras").onclick = (e) => {
  if (e.target.dataset.era) setEra(e.target.dataset.era);
};
if (query.get("view") === "notes") enterNotes();
$("methodLink").onclick = $("about").onclick;
