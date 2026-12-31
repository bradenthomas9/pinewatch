const test = require("node:test"),
  assert = require("node:assert/strict");
global.window = global;
require("../data/atlas");
const D = global.ATLAS,
  M = require("../model")(D),
  reference = require("./county_histograms.json").counties;
test("41 distinct annual rasters and 32 unique Census counties", () => {
  assert.equal(
    new Set(Object.values(require("../data/checksums.json"))).size,
    41,
  );
  assert.equal(new Set(D.counties.map((c) => c.fips)).size, 32);
  assert.equal(Object.keys(D.annual).length, 41);
  assert.equal(M.years.length, 9);
  for (const [year, rows] of Object.entries(D.annual)) {
    assert.equal(rows.length, 33);
    rows.forEach((row, id) =>
      assert.equal(M.sum(row), M.sum(D.annual[1985][id])),
    );
    rows[0].forEach((n, k) =>
      assert.equal(n, M.sum(rows.slice(1).map((r) => r[k]))),
    );
  }
});
test("all 1,188 transition matrices reconcile with annual areas and gross change", () => {
  assert.equal(Object.keys(D.pairs).length, 36);
  for (const a of M.years)
    for (const b of M.years.filter((y) => y > a)) {
      for (let id = 0; id <= 32; id++) {
        const row = D.pairs[a + "-" + b][id];
        assert.equal(row.length, 25);
        for (let k = 0; k < 5; k++) {
          assert.equal(M.sum(row.slice(k * 5, k * 5 + 5)), D.annual[a][id][k]);
          assert.equal(
            M.sum(row.filter((_, i) => i % 5 === k)),
            D.annual[b][id][k],
          );
          const s = M.summary(a, b, id, k);
          assert.ok(Math.abs(s.delta - (s.gained - s.lost)) < 1e-7);
        }
      }
    }
});
test("mean absolute class-share errors for 31 counties with comparable coverage are below 0.25 percentage points", () => {
  D.groups.forEach((codes, k) => {
    const errors = [];
    for (const [year, rows] of Object.entries(D.annual))
      D.counties.forEach(({ fips }, i) => {
        if (fips === "48361") return;
        const stats = reference[fips].years[year];
        const ref = M.sum(codes.map((code) => stats[code]?.[0] || 0));
        errors.push(
          Math.abs((100 * rows[i + 1][k]) / M.sum(rows[i + 1]) - ref),
        );
      });
    const avg = M.sum(errors) / errors.length;
    console.log(
      M.names[k],
      avg.toFixed(3),
      "pp mean absolute error, max",
      Math.max(...errors).toFixed(3),
    );
    assert.ok(avg < 0.25);
  });
});
test("Orange coverage difference is stable and concentrated in open water", () => {
  const i = D.counties.findIndex((c) => c.fips === "48361") + 1;
  for (const [year, rows] of Object.entries(D.annual)) {
    const ref = reference["48361"].years[year];
    const diff =
      M.sum(rows[i]) * 0.0081 - M.sum(Object.values(ref).map((r) => r[1]));
    const water = rows[i][2] * 0.0081 - ref[11][1];
    assert.ok(diff > 75 && diff < 80);
    assert.ok(water > diff * 0.85 && water < diff * 1.05);
  }
});
