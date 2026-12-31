"""Generate forest composition and proximity to roads mapped at baseline."""
import hashlib
import json
import numpy as np
import rasterio
from rasterio.features import rasterize
from rasterio.transform import from_origin
from scipy.ndimage import distance_transform_edt
from build import counties, read, OUT, X, Y, WIDTH, HEIGHT, STEP, CACHE
from fetch import download


def main():
    CACHE.mkdir(exist_ok=True)
    zones = rasterize(
        [(g, i + 1) for i, (_, g) in enumerate(counties.values())],
        out_shape=(HEIGHT, WIDTH), transform=from_origin(X, Y, STEP, STEP),
        dtype="uint8",
    )

    def tally(mask):
        values = np.bincount(zones[mask], minlength=len(counties)+1)
        values[0] = values[1:].sum()
        return values.tolist()

    years = list(range(1985, 2026, 5))
    checks = json.loads((OUT/"checksums.json").read_text())
    mix, roads, pairs, developed = {}, {}, {}, {}
    for year in years:
        download(year)
        land = read(year)
        if hashlib.sha256(land.tobytes()).hexdigest() != checks[str(year)]:
            raise ValueError(f"Rebuild the atlas before using revised {year} data")
        mix[year] = [tally(land == code) for code in (42, 41, 43)]
        developed[year] = (land >= 21) & (land <= 24)

    for i, start in enumerate(years[:-1]):
        download(start, roads=True)
        with rasterio.open(CACHE/f"roads-{start}.tif") as src:
            road = src.read(1)
        if not np.isin(road, [0,1,2]).all() or not np.any(road == 1):
            raise ValueError(f"Unexpected descriptor codes for {start}")
        roads[start] = hashlib.sha256(road.tobytes()).hexdigest()
        # Calculate distance before cropping to counties so roads across borders count.
        near = distance_transform_edt(road != 1, sampling=STEP) <= 500
        evergreen = read(start) == 42
        for end in years[i+1:]:
            gain = developed[end] & ~developed[start]
            pairs[f"{start}-{end}"] = {
                "near": tally(gain & near),
                "evergreen": tally(gain & evergreen),
            }
        print(start, flush=True)
    context = dict(mix=mix, roadChecksums=roads, pairs=pairs)
    (OUT/"context.js").write_text("window.CONTEXT="+json.dumps(context,separators=(",",":"))+";\n")


if __name__ == "__main__":
    main()
