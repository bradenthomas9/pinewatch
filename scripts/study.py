import json
from pathlib import Path
from shapely.geometry import shape
from shapely.ops import transform
from pyproj import Transformer

ROOT = Path(__file__).resolve().parents[1]
NAMES = "Anderson Angelina Bowie Camp Cass Cherokee Gregg Hardin Harrison Houston Jasper Marion Montgomery Morris Nacogdoches Newton Orange Panola Polk Rusk Sabine San_Augustine San_Jacinto Shelby Smith Titus Trinity Tyler Upshur Walker Wood Liberty".replace(
    "_", "-"
).split()
project = Transformer.from_crs(4326, 5070, always_xy=True).transform
counties = {
    f["properties"]["name"]: (f["id"], transform(project, shape(f["geometry"])))
    for f in json.loads((ROOT / "geography/east-texas-counties.geojson").read_text())[
        "features"
    ]
    if f["properties"]["name"].replace(" ", "-") in NAMES
}
if __name__ == "__main__":
    from shapely.ops import unary_union

    print(len(counties), unary_union([g for _, g in counties.values()]).bounds)
