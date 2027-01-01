"""Pack 90 m samples with two codes per byte. Store XOR deltas between checkpoints."""

import gzip
import hashlib
import json

import numpy as np
from build import DETAIL, GROUPS, OUT, YEARS, read
from fetch import HEIGHT, STEP, WIDTH, X, Y
from rasterio.features import rasterize
from rasterio.transform import from_origin
from study import counties


def generate():
    checks = json.loads((OUT / "checksums.json").read_text())
    atlas = json.loads(
        (OUT / "atlas.js").read_text().split("=", 1)[1].strip().rstrip(";")
    )
    zones = rasterize(
        [(g, i + 1) for i, (_, g) in enumerate(counties.values())],
        out_shape=(HEIGHT, WIDTH),
        transform=from_origin(X, Y, STEP, STEP),
        dtype="uint8",
    )
    idx = np.flatnonzero(zones)
    ids = zones.ravel()[idx].astype(np.int32) - 1
    # Zero is reserved. Every observed NLCD class fits in a four-bit index.
    lut = np.zeros(256, np.uint8)
    lut[[code for group in GROUPS for code in group]] = range(1, 16)
    if set(np.unique(ids)) != set(range(len(counties))):
        raise ValueError("Incomplete county raster")
    frames = {}
    result = {}
    target = OUT / "annual"
    target.mkdir(exist_ok=True)
    previous = None
    for y in YEARS:
        src = read(y)
        if hashlib.sha256(src).hexdigest() != checks[str(y)]:
            raise ValueError(f"Grid mismatch for {y}. Re-fetch the coverage.")
        codes = lut[src]
        packed = (codes[:, ::2] << 4) | codes[:, 1::2]
        chunk = packed if y % 5 == 0 else packed ^ previous
        raw = gzip.compress(chunk.tobytes(), 5, mtime=0)
        path = target / f"{y}.bin"
        if not path.exists() or path.read_bytes() != raw:
            path.write_bytes(raw)
        previous = packed
        frames[y] = DETAIL[src.ravel()[idx]]
        print(y, len(raw), flush=True)
    # Each of the nine detailed classes maps into one of five atlas classes.
    grouping = np.eye(5, dtype=np.int64)[np.minimum(np.arange(9), 4)]
    offset = ids * 81
    for y, end in frames.items():
        for x, start in frames.items():
            if x >= y:
                break
            key = f"{x}-{y}"
            rows = np.bincount(
                offset + start * 9 + end, minlength=len(counties) * 81
            ).reshape(len(counties), 81)
            matrix = [rows.sum(axis=0).tolist(), *rows.tolist()]
            grouped = grouping.T @ np.asarray(matrix).reshape(-1, 9, 9) @ grouping
            if not np.array_equal(
                grouped.sum(2), atlas["annual"][str(x)]
            ) or not np.array_equal(grouped.sum(1), atlas["annual"][str(y)]):
                raise ValueError(f"Annual totals disagree for {key}")
            if key in atlas["detailedPairs"]:
                if (
                    atlas["detailedPairs"][key] != matrix
                    or atlas["pairs"][key] != grouped.reshape(-1, 25).tolist()
                ):
                    raise ValueError(f"Legacy transitions disagree for {key}")
            else:
                result[key] = matrix
        print("Pairs through", y, flush=True)
    # Reuse the original five-year comparisons already embedded in atlas.js.
    (OUT / "intervals.js").write_text(
        "window.INTERVALS=" + json.dumps(result, separators=(",", ":")) + ";\n"
    )


if __name__ == "__main__":
    generate()
