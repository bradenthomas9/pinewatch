#!/usr/bin/env python3
"""Extract East Texas counties from US Census 2023 1:500,000 boundaries.
Requires GDAL ogr2ogr and Python 3. Download SOURCE to a local ZIP first.
Usage: python extract_counties.py /path/to/cb_2023_us_county_500k.zip
"""

import json
import subprocess
import sys
from pathlib import Path

SOURCE = "https://www2.census.gov/geo/tiger/GENZ2023/shp/cb_2023_us_county_500k.zip"
archive = Path(sys.argv[1]).resolve()
raw = subprocess.check_output(
    [
        "ogr2ogr",
        "-f",
        "GeoJSON",
        "/vsistdout/",
        f"/vsizip/{archive}/cb_2023_us_county_500k.shp",
        "-where",
        "STATEFP = '48'",
        "-t_srs",
        "EPSG:4326",
    ]
)
features = json.loads(raw)["features"]


def ring_moments(ring):
    area2 = xsum = ysum = 0.0
    for a, b in zip(ring, ring[1:]):
        cross = a[0] * b[1] - b[0] * a[1]
        area2 += cross
        xsum += (a[0] + b[0]) * cross
        ysum += (a[1] + b[1]) * cross
    return area2, xsum, ysum


def centroid(geometry):
    polygons = (
        [geometry["coordinates"]]
        if geometry["type"] == "Polygon"
        else geometry["coordinates"]
    )
    area = xs = ys = 0.0
    for polygon in polygons:
        for i, ring in enumerate(polygon):
            a, x, y = ring_moments(ring)
            sign = (1 if i == 0 else -1) * (1 if a > 0 else -1)
            area += sign * a
            xs += sign * x
            ys += sign * y
    return xs / (3 * area), ys / (3 * area)


def rounded(value):
    if isinstance(value, list):
        return [rounded(v) for v in value]
    return round(value, 4)


out = []
for feature in features:
    geom = feature["geometry"]
    lon, lat = centroid(geom)
    if -96.5 <= lon <= -93 and 29.5 <= lat <= 34:
        p = feature["properties"]
        out.append(
            {
                "type": "Feature",
                "id": p["GEOID"],
                "properties": {"name": p["NAME"], "fips": p["GEOID"]},
                "geometry": {
                    "type": geom["type"],
                    "coordinates": rounded(geom["coordinates"]),
                },
            }
        )
out.sort(key=lambda f: f["id"])
dest = Path(__file__).parent / "east-texas-counties.geojson"
dest.write_text(
    json.dumps({"type": "FeatureCollection", "features": out}, separators=(",", ":"))
    + "\n"
)
print(f"{len(out)} counties written to {dest}")
