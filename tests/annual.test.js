const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const { createHash } = require("node:crypto");
const { gunzipSync } = require("node:zlib");
const window = {};
for (const path of ["data/atlas.js", "data/intervals.js"])
  vm.runInNewContext(fs.readFileSync(path, "utf8"), {window});
const D = window.ATLAS;
const model = vm.runInNewContext(fs.readFileSync("model.js", "utf8") + "\ncreateModel(window.ATLAS)", {window});

test("annual checkpoint and delta rasters recover every published sample", () => {
  const hashes = require("../data/checksums.json");
  const codes = [0, ...D.groups.flat()];
  const decoded = Buffer.alloc(D.width * D.height);
  let last;
  assert.equal(model.allYears.length, 41);
  for (const y of model.allYears) {
    const bytes = gunzipSync(fs.readFileSync("data/annual/" + y + ".bin"));
    assert.equal(bytes.length * 2, decoded.length);
    for (let i = 0; i < bytes.length; i++) {
      if (y % 5) bytes[i] ^= last[i];
      decoded[2*i] = codes[bytes[i] >> 4];
      decoded[2*i+1] = codes[bytes[i] & 15];
    }
    assert.equal(createHash("sha256").update(decoded).digest("hex"), hashes[y]);
    last = bytes;
  }
});

test("detailed transfers reconcile with gross loss and gain for every annual pair", () => {
  let count = 0;
  for (const a of model.allYears) for (const b of model.allYears) {
    if (a >= b) continue;
    for (let id = 0; id <= D.counties.length; id++) {
      const rows = model.detailedTransfers(a,b,id);
      for (let k = 0; k < 5; k++) {
        const s = model.summary(a,b,id,k);
        const acres = side => model.sum(rows.filter(r => Math.min(4,r[side]) === k).map(r => r.area));
        assert.ok(Math.abs(acres("from") - s.lost) < 0.001);
        assert.ok(Math.abs(acres("to") - s.gained) < 0.001);
      }
      count++;
    }
  }
  assert.equal(count, 27060);
});

