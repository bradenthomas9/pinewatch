"""Fetch the official MRLC Viewer annual land-cover histograms for the study counties."""

import argparse
from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
from time import sleep
from urllib.error import HTTPError, URLError
from urllib.request import urlopen

from study import counties

VIEWER = "https://www.mrlc.gov/viewer/"
API = "https://edcintl.cr.usgs.gov/geoengine5/rest/timeseries/version/5.0"
DATASET = "Land-Cover-Native_conus_year_data"
BOUNDARY = "mrlc_shapefile_counties-native:shapefile_counties-native"
YEARS = tuple(map(str, range(1985, 2026)))
CLASSES = (11, 12, 21, 22, 23, 24, 31, 41, 42, 43, 52, 71, 81, 82, 90, 95)


def fetch_county(item):
    """Use an interior county point in EPSG:5070 and verify the response FIPS."""
    name, (fips, geometry) = item
    point = geometry.representative_point()
    seasons = "%2C".join(YEARS)
    url = (
        f"{API}/vector_dataset/{BOUNDARY}/raster_dataset/{DATASET}"
        f"/periodicity/year/statistic/data/lat/{point.y:.3f}/lon/{point.x:.3f}"
        f"/seasons/{seasons}/zonal_stat_type/histogram/mean-median/false"
    )
    for attempt in range(3):
        try:
            with urlopen(url, timeout=45) as response:
                result = json.load(response)[DATASET]
            break
        except (HTTPError, URLError, TimeoutError):
            if attempt == 2:
                raise
            sleep(2**attempt)

    if str(result["POLY_ID"]) != str(fips):
        raise ValueError(f"Expected county {name} ({fips}), got {result['POLY_ID']}")
    if set(result["data"]) != set(YEARS):
        raise ValueError(f"Incomplete annual coverage for {name} ({fips})")

    series = {}
    for year in YEARS:
        granules = result["data"][year]
        if len(granules) != 1 or granules[0]["granule_start"] != f"{year}-01-01":
            raise ValueError(f"Unexpected annual records for {name} in {year}")
        classes = granules[0]["value"]
        if not set(map(int, classes)).issubset(CLASSES):
            raise ValueError(f"Unexpected land-cover classes for {name} in {year}")
        if abs(sum(values[0] for values in classes.values()) - 100) > 0.01:
            raise ValueError(f"Class percentages do not total 100 for {name} in {year}")
        series[year] = classes
    print(f"{name} ({fips}): {len(series)} years", flush=True)
    return str(fips), {"name": name, "source_url": url, "years": series}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--output",
        type=Path,
        default=Path(__file__).parent.parent / "tests" / "county_histograms.json",
    )
    args = parser.parse_args()
    with ThreadPoolExecutor(max_workers=6) as pool:
        results = dict(pool.map(fetch_county, sorted(counties.items())))
    payload = {
        "source": VIEWER,
        "product": "USGS Annual NLCD CONUS land cover, 1985–2025",
        "fields": ["area_percent", "area_km2"],
        "class_codes": CLASSES,
        "counties": results,
    }
    args.output.write_text(json.dumps(payload, separators=(",", ":")) + "\n")


if __name__ == "__main__":
    main()
