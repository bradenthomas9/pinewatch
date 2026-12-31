"""Track individual forest sample histories at annual resolution."""
import hashlib
import json
import numpy as np
from rasterio.features import rasterize
from rasterio.transform import from_origin
from build import counties, read, OUT, X, Y, WIDTH, HEIGHT, STEP, LOOKUP


def histories(data, zones, start, n_zones):
    """Data contains only sites mapped forest at start. Code zero means forest."""
    def tally(mask):
        counts = np.bincount(zones[mask], minlength=n_zones + 1)
        counts[0] = counts[1:].sum()
        return counts.tolist()

    run = np.zeros(len(zones), dtype=np.int8)
    first = np.zeros(len(zones), dtype=np.int8)
    ten = np.zeros(len(zones), dtype=bool)
    longest = np.zeros_like(run)
    for t in range(1, len(data)):
        forest = data[t] == 0
        run = np.where(forest, 0, run + 1)
        longest = np.maximum(longest, run)
        # Record the first nonforest year of the first two-year absence.
        first[(run == 2) & (first == 0)] = t - 1
        confirmed = forest & (data[t - 1] == 0)
        if t >= 11:
            ten |= (first == t - 10) & confirmed
        if t % 5:
            continue
        changed = first > 0
        eligible = changed & (first <= t - 10)
        yield f"{start}-{start+t}", dict(
            departed=tally(changed),
            returned=tally(changed & confirmed),
            recent=tally(changed & forest & ~confirmed),
            developed=tally(changed & (data[t] == 1)),
            openLand=tally(changed & (data[t] == 4)),
            wetOrWater=tally(changed & ((data[t] == 2) | (data[t] == 3))),
            single=tally(longest == 1),
            singleBack=tally((longest == 1) & confirmed),
            strict=tally(longest >= 3),
            strictBack=tally((longest >= 3) & confirmed),
            eligible=tally(eligible),
            tenBack=tally(ten),
        )


def main():
    zones = rasterize(
        [(g, i + 1) for i, (_, g) in enumerate(counties.values())],
        out_shape=(HEIGHT, WIDTH), transform=from_origin(X,Y,STEP,STEP),
        dtype="uint8",
    )
    idx = np.flatnonzero(zones)
    ids = zones.ravel()[idx]
    checks = json.loads((OUT / "checksums.json").read_text())
    stack = []
    for y in range(1985, 2026):
        raw = read(y)
        if hashlib.sha256(raw.tobytes()).hexdigest() != checks[str(y)]:
            raise ValueError(f"Land-cover revision at {y}. Rebuild atlas first.")
        stack.append(LOOKUP[raw.ravel()[idx]])
    result = {}
    for k in range(0, 40, 5):
        forest = np.flatnonzero(stack[k] == 0)
        series = [row[forest] for row in stack[k:]]
        result.update(histories(series, ids[forest], 1985+k, len(counties)))
        print(1985+k, flush=True)
        del series
    (OUT / "history.js").write_text("window.FOREST_HISTORY="+json.dumps(result,separators=(",",":"))+";\n")


if __name__ == "__main__":
    main()
