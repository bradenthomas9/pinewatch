"""Request aligned samples on an equal-area grid from MRLC GeoServer."""

from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import time
import numpy as np
import rasterio as rio
import subprocess
import sys

SOURCE = "https://www.mrlc.gov/geoserver/mrlc_Land-Cover-Native_conus_year_data/wcs"
CACHE = Path(__file__).resolve().parents[1] / ".cache"
X, Y = -13605, 1192305
WIDTH, HEIGHT = 3000, 5000
STEP = 90
BOUNDS = (X, Y - HEIGHT * STEP, X + WIDTH * STEP, Y)


def download(year, roads=False):
    path = CACHE / (f"roads-{year}.tif" if roads else f"{year}.tif")
    layer = "Impervious-Descriptor" if roads else "Land-Cover"
    if path.exists():
        return
    params = dict(
        service="WCS",
        version="1.0.0",
        request="GetCoverage",
        coverage=f"{layer}-Native_conus_year_data",
        CRS="EPSG:5070",
        BBOX=",".join(map(str, BOUNDS)),
        WIDTH=WIDTH,
        HEIGHT=HEIGHT,
        TIME=f"{year}-01-01T00:00:00.000Z",
        format="GeoTIFF",
    )
    for attempt in range(3):
        try:
            url = SOURCE.replace("Land-Cover", layer) + "?" + "&".join(f"{k}={v}" for k, v in params.items())
            raw = subprocess.check_output(["curl", "-LsS", "--max-time", "150", url])
            if raw[:2] not in (b"II", b"MM"):
                raise ValueError((url, raw[:500]))
            with rio.MemoryFile(raw) as mem, mem.open() as src:
                assert (
                    src.crs.to_epsg() == 5070
                    and np.allclose(src.bounds, BOUNDS, rtol=0, atol=0.01)
                    and src.shape == (HEIGHT, WIDTH)
                ), src.profile
                print(year, src.bounds, src.read(1).mean(), flush=True)
            path.with_suffix(".part").write_bytes(raw)
            path.with_suffix(".part").replace(path)
            return
        except Exception as err:
            print(year, err, flush=True)
            if attempt == 2:
                raise
            time.sleep(3 * 2**attempt)


if __name__ == "__main__":
    CACHE.mkdir(exist_ok=True)
    with ThreadPoolExecutor(3) as pool:
        list(
            pool.map(
                download,
                map(int, sys.argv[1:]) if len(sys.argv) > 1 else range(1985, 2026),
            )
        )
