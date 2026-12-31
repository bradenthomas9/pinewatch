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
test("all detailed classes roll up to the five map groups without changing totals", () => {
  assert.deepEqual(D.detailCodes, [31, 52, 71, 81, 82]);
  for (const [key, regions] of Object.entries(D.pairs)) {
    const [a, b] = key.split("-").map(Number);
    regions.forEach((broad, id) => {
      const detail = D.detailedPairs[key][id],
        folded = Array(25).fill(0);
      assert.equal(detail.length, 81);
      detail.forEach((n, i) => {
        folded[Math.min(4, Math.floor(i / 9)) * 5 + Math.min(4, i % 9)] += n;
      });
      assert.deepEqual(folded, broad);
      const sum = (rows) => M.sum(rows.map((r) => r.area));
      assert.ok(
        Math.abs(
          sum(M.detailedTransfers(a, b, id)) - sum(M.transfers(a, b, id)),
        ) < 1e-6,
      );
    });
  }
});
test("Nacogdoches, 2020–2025, identifies the leading transitions and preserves changed acres", () => {
  const rows = M.detailedTransfers(
    2020,
    2025,
    D.counties.findIndex((c) => c.fips === "48347") + 1,
  );
  assert.equal(Math.round(M.sum(rows.map((r) => r.area))), 65551);
  assert.deepEqual(
    rows
      .slice(0, 3)
      .map((r) => [
        M.detailNames[r.from],
        M.detailNames[r.to],
        Math.round(r.area),
      ]),
    [
      ["Shrubland", "Forest", 27307],
      ["Forest", "Grassland", 19753],
      ["Forest", "Shrubland", 8210],
    ],
  );
});
require("../data/context.js");
test("forest composition reconciles for every county and snapshot", () => {
  for (const year of M.years) {
    D.annual[year].forEach((r, id) => {
      assert.equal(M.sum(CONTEXT.mix[year].map((group) => group[id])), r[0]);
    });
  }
});
test("road proximity and evergreen conversions are subsets of gross development", () => {
  assert.equal(new Set(Object.values(CONTEXT.roadChecksums)).size, 8);
  for (const [key, matrices] of Object.entries(D.pairs)) {
    const [a, b] = key.split("-").map(Number);
    const { near, evergreen } = CONTEXT.pairs[key];
    for (const counts of [near, evergreen])
      assert.equal(counts[0], M.sum(counts.slice(1)));
    matrices.forEach((row, id) => {
      assert.ok(near[id] >= 0 && near[id] <= D.annual[b][id][1] - row[6]);
      assert.ok(evergreen[id] >= 0 && evergreen[id] <= row[1]);
    });
  }
});

require("../data/history.js");
test("all forest histories conserve area and use nested observation windows", () => {
  assert.deepEqual(
    Object.keys(FOREST_HISTORY).sort(),
    Object.keys(D.pairs).sort(),
  );
  for (const [key, rows] of Object.entries(FOREST_HISTORY)) {
    const [start, end] = key.split("-").map(Number);
    for (const counts of Object.values(rows)) {
      assert.equal(counts.length, 33);
      assert.equal(counts[0], M.sum(counts.slice(1)));
    }
    D.pairs[key].forEach((matrix, id) => {
      const r = Object.fromEntries(
        Object.entries(rows).map(([k, v]) => [k, v[id]]),
      );
      assert.equal(
        r.departed,
        r.returned + r.recent + r.developed + r.openLand + r.wetOrWater,
      );
      assert.ok(r.departed + r.single <= D.annual[start][id][0]);
      assert.ok(r.returned + r.recent <= matrix[0]);
      assert.ok(r.developed <= matrix[1] && r.openLand <= matrix[4]);
      assert.ok(
        r.strict <= r.departed &&
          r.strictBack <= r.returned &&
          r.strictBack <= r.strict,
      );
      assert.ok(r.singleBack <= r.single);
      assert.ok(r.tenBack <= r.eligible && r.eligible <= r.departed);
      if (end - start <= 10) assert.equal(r.eligible, 0);
    });
  }
});

require("../data/woods.js");
test("all-year forest matches annual histories and woody wetlands stay separate", () => {
  const h = FOREST_HISTORY["1985-2025"];
  for (const values of [WOODS.forest, WOODS.wet])
    assert.equal(values[0], M.sum(values.slice(1)));
  WOODS.forest.forEach((n, i) => {
    assert.equal(n, D.annual[1985][i][0] - h.departed[i] - h.single[i]);
    for (const year of Object.values(D.annual))
      assert.ok(WOODS.wet[i] <= year[i][3]);
  });
});
