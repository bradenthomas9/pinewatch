// Calculations use unrounded sample counts. Only the presentation layer rounds.
function createModel(data) {
  const acres = data.step ** 2 / 4046.8564224;
  const names = ["Forest", "Developed", "Open water", "Wetlands", "Other"];
  const years = Object.keys(data.annual)
    .map(Number)
    .filter((y) => y % 5 === 0);
  const sum = (v) => v.reduce((a, b) => a + b, 0);
  const zone = (id) =>
    id ? data.counties[id - 1].name + " County" : "East Texas";
  const value = (year, id, k) => data.annual[year][id][k] * acres;
  function summary(a, b, id, k) {
    const matrix = data.pairs[a + "-" + b][id],
      from = value(a, id, k),
      to = value(b, id, k),
      retained = matrix[k * 6] * acres;
    return {
      from,
      to,
      delta: to - from,
      percent: from ? (to / from - 1) * 100 : null,
      lost: from - retained,
      gained: to - retained,
      retained,
    };
  }
  function transfers(a, b, id) {
    return data.pairs[a + "-" + b][id]
      .map((n, i) => ({ from: Math.floor(i / 5), to: i % 5, area: n * acres }))
      .filter((d) => d.from !== d.to)
      .sort((x, y) => y.area - x.area);
  }
  return { acres, names, years, sum, zone, value, summary, transfers };
}
if (typeof module !== "undefined") module.exports = createModel;
