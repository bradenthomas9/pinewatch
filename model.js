// Calculations use unrounded sample counts. Only the presentation layer rounds.
function createModel(data) {
  const acres = data.step ** 2 / 4046.8564224;
  const names = ["Forest", "Developed", "Open water", "Wetlands", "Open land"];
  const openTypes = {
    31: "Barren land",
    52: "Shrubland",
    71: "Grassland",
    81: "Pasture / hay",
    82: "Cropland",
  };
  const detailNames = [
    ...names.slice(0, 4),
    ...data.detailCodes.map((code) => openTypes[code]),
  ];
  const allYears = Object.keys(data.annual).map(Number);
  const years = allYears.filter((y) => y % 5 === 0);
  const sum = (v) => v.reduce((a, b) => a + b, 0);
  const zone = (id) =>
    id ? data.counties[id - 1].name + " County" : "East Texas";
  const value = (year, id, k) => data.annual[year][id][k] * acres;
  function detail(a, b, id) {
    const key = a + "-" + b;
    return (data.detailedPairs[key] || window.INTERVALS[key])[id];
  }
  function matrixFor(a, b, id) {
    const existing = data.pairs[a + "-" + b];
    if (existing) return existing[id];
    const row = Array(25).fill(0);
    if (a === b) {
      data.annual[a][id].forEach((count, i) => row[i * 6] = count);
      return row;
    }
    const width = detailNames.length;
    detail(a, b, id).forEach((n, i) => {
      const from = Math.min(4, Math.floor(i / width));
      const to = Math.min(4, i % width);
      row[from * 5 + to] += n;
    });
    return row;
  }
  function summary(a, b, id, k) {
    const matrix = matrixFor(a, b, id),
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
    return matrixFor(a, b, id)
      .map((n, i) => ({ from: Math.floor(i / 5), to: i % 5, area: n * acres }))
      .filter((d) => d.from !== d.to)
      .sort((x, y) => y.area - x.area);
  }
  // Keep the headline definition stable. Transfers within the open-land
  // family do not count toward changes between the five map categories.
  function detailedTransfers(a, b, id) {
    const width = detailNames.length;
    if (a === b) return [];
    return detail(a, b, id)
      .map((count, index) => ({
        from: Math.floor(index / width),
        to: index % width,
        area: count * acres,
      }))
      .filter((r) => r.area > 0 && Math.min(4, r.from) !== Math.min(4, r.to))
      .sort((x, y) => y.area - x.area);
  }
  return {
    acres,
    names,
    detailNames,
    years,
    allYears,
    sum,
    zone,
    value,
    summary,
    transfers,
    detailedTransfers,
  };
}
if (typeof module !== "undefined") module.exports = createModel;
