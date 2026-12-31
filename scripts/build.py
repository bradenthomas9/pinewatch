"""Build a static atlas of aligned raster samples and county cross-tabulations."""

from fetch import CACHE, WIDTH, HEIGHT, X, Y, STEP
from study import ROOT, project, counties
from rasterio.features import rasterize
from rasterio.transform import from_origin
from shapely.ops import transform
from PIL import Image
import rasterio
import numpy as np
import json, hashlib

OUT = ROOT / "data"
GROUPS = [[41, 42, 43], [21, 22, 23, 24], [11], [90, 95], [31, 52, 71, 81, 82]]
LOOKUP = np.full(256, 255, np.uint8)
for i, codes in enumerate(GROUPS):
    LOOKUP[codes] = i
# Split open land into the source classes for the transition list.
DETAIL_CODES = GROUPS[-1]
DETAIL = LOOKUP.copy()
for i, code in enumerate(DETAIL_CODES, start=4):
    DETAIL[code] = i
YEARS = range(1985, 2026)
CITIES = {
    "Tyler": (-95.301, 32.351),
    "Longview": (-94.74, 32.50),
    "Texarkana": (-94.047, 33.426),
    "Nacogdoches": (-94.655, 31.604),
    "Lufkin": (-94.729, 31.338),
    "Palestine": (-95.631, 31.762),
    "Livingston": (-94.933, 30.711),
    "Huntsville": (-95.55, 30.723),
    "Conroe": (-95.456, 30.312),
    "Jasper": (-94.0, 30.921),
    "Marshall": (-94.367, 32.545),
    "Orange": (-93.736, 30.096),
    "Center": (-94.18, 31.796),
    "Crockett": (-95.456, 31.318),
    "Henderson": (-94.8, 32.153),
    "Woodville": (-94.415, 30.775),
    "Carthage": (-94.338, 32.157),
    "Atlanta": (-94.164, 33.113),
    "Mt. Pleasant": (-94.969, 33.156),
    "Rusk": (-95.15, 31.796),
    "Liberty": (-94.796, 30.058),
    "Beaumont": (-94.126, 30.08),
    "San Augustine": (-94.106, 31.529),
    "Gilmer": (-94.942, 32.728),
}


def pixel(x, y):
    return ((x - X) / STEP, (Y - y) / STEP)


def describe():
    result = []
    for name, (fips, g) in counties.items():
        p = transform(pixel, g.simplify(100, preserve_topology=True))
        rings = [
            list(poly.exterior.coords)
            for poly in (p.geoms if p.geom_type == "MultiPolygon" else [p])
        ]
        result.append(
            dict(
                name=name,
                fips=fips,
                rings=[[[round(x, 1), round(y, 1)] for x, y in ring] for ring in rings],
                bounds=p.bounds,
            )
        )
    return result


def read(year):
    with rasterio.open(CACHE / f"{year}.tif") as src:
        a = src.read(1)
        assert np.all(LOOKUP[a] != 255), year
        return a


def atlas_image(year, a):
    # Keep subclass detail in the visual tiles. Green and blue are reserved.
    img = Image.fromarray(a[1::2, 1::2])
    img.save(OUT / f"{year}.png", compress_level=6)


def build():
    OUT.mkdir(exist_ok=True)
    zones = rasterize(
        [(g, i + 1) for i, (_, g) in enumerate(counties.values())],
        out_shape=(HEIGHT, WIDTH),
        transform=from_origin(X, Y, STEP, STEP),
        dtype="uint8",
    )
    idx = np.flatnonzero(zones)
    county_id = zones.ravel()[idx].astype(np.int32) - 1

    def matrix(a, b, width):
        counts = np.bincount(
            county_id * width**2 + a * width + b, minlength=width**2 * len(counties)
        ).reshape(-1, width**2)
        return [counts.sum(axis=0).tolist(), *counts.tolist()]

    meta = dict(
        counties=describe(),
        cities={k: list(map(round, pixel(*project(*pt)))) for k, pt in CITIES.items()},
        width=WIDTH,
        height=HEIGHT,
        step=STEP,
        groups=GROUPS,
        annual={},
        pairs={},
        detailedPairs={},
        detailCodes=DETAIL_CODES,
    )
    frames = {}
    checks = {}
    for year in YEARS:
        a = read(year)
        checks[year] = hashlib.sha256(a.tobytes()).hexdigest()
        b = LOOKUP[a.ravel()[idx]]
        counts = np.bincount(county_id * 5 + b, minlength=len(counties) * 5).reshape(
            -1, 5
        )
        meta["annual"][year] = [counts.sum(axis=0).tolist(), *counts.tolist()]
        if year % 5 == 0:
            atlas_image(year, a)
            detail = DETAIL[a.ravel()[idx]]
            for past, (base, previous_detail) in frames.items():
                key = f"{past}-{year}"
                meta["pairs"][key] = matrix(base, b, 5)
                meta["detailedPairs"][key] = matrix(
                    previous_detail, detail, 4 + len(DETAIL_CODES)
                )
            frames[year] = (b, detail)
        print(year, meta["annual"][year][0], flush=True)
    assert len(set(checks.values())) == len(YEARS)
    (OUT / "checksums.json").write_text(json.dumps(checks, indent=2) + "\n")
    (OUT / "atlas.js").write_text(
        "window.ATLAS=" + json.dumps(meta, separators=(",", ":")) + ";\n"
    )


if __name__ == "__main__":
    build()
