# Pinewatch

**Where did East Texas forest go?** Pinewatch follows land cover across 32 counties from 1985 through 2025. Drag the map divider, isolate forest loss and gain, or trace the land uses behind a county's net change. Annual charts and downloadable data come from the same sample grid as the transition tables.

![Land around Conroe in 1985 and 2025, showing the spread of developed land in orange along the highway and lake](docs/conroe.png)

## A finding to explore

Montgomery County gained an estimated **161,003 developed acres**, about 29% of the study area's net increase. Select **Counties → Developed → Largest gain first**, choose Montgomery, then switch to **Change**. Look for growth south of Conroe and around the lake. Switch to **Compare** to see the original land cover.

| Across the 32 counties | 1985–2025 net area | Relative change |
| --- | ---: | ---: |
| Forest | −815,047 acres | −11.5% |
| Developed | +551,050 acres | +52.8% |
| Open water | +17,123 acres | +3.5% |

The forest total combines **1,829,072 acres lost** with **1,014,025 acres gained**. Approximately 355,728 acres classified as forest in 1985 were developed in 2025. Most forest loss ended in the broad “Open land” group, which includes pasture, crops, shrubland and grassland. An endpoint comparison cannot distinguish permanent clearing from a harvest and regrowth cycle.

## Run locally

The browser uses the checked-in atlas, with no account, API key or build step. From a terminal with Python 3 installed, run

```sh
git clone https://github.com/bradenthomas9/pinewatch.git
cd pinewatch
python -m http.server 8080 --bind 127.0.0.1
```

Open [Pinewatch](http://127.0.0.1:8080/) or [jump to Montgomery County](http://127.0.0.1:8080/?a=1985&b=2025&county=48339&mode=change&k=1). Serve over HTTP so the browser can read raster pixels. For static hosting, serve the repository root or copy the HTML, CSS, root JavaScript files, pine.svg, data and fonts together.

Drag the timeline or play through all 41 annual observations. Choose any two years from 1985 through 2025. Forest history and road proximity remain available for pairs of five-year milestones. **Land cover** displays the end year. **Compare** reveals both snapshots. **Change** highlights loss, gain and retention in the selected class. The map starts near Lufkin and Nacogdoches. Use the fit button to see the full study area. Pan and zoom only affect the view. The area selector controls the statistics. CSV export includes every year in the selected interval and all five cover groups.

## Engineering

| Component | Responsibility |
| --- | --- |
| [Acquisition](scripts/fetch.py) | Retrieve GeoTIFFs over WCS 1.0, verify CRS, bounds and shape, cache each complete response atomically. |
| [Processing](scripts/build.py) | Rasterize county masks and vectorize annual counts and paired transitions with NumPy and Rasterio. |
| [Analysis](model.js) | Convert counts to acres, separate gross and net changes and rank transitions. |
| [Map](map.js) | Decode class IDs in the browser, color on Canvas, cache three frames and ignore stale asynchronous requests. |
| [Interface](app.js) | Coordinate the time controls, county selector, charts, URL state and CSV export. |

The browser requests only the displayed dates. All county cross-tabulations are precomputed. The full 41-year source stack stays out of Git.

## Methods and limits

The [USGS Annual NLCD](https://www.usgs.gov/centers/eros/science/annual-nlcd-data-access) is a Landsat-derived classification. Pinewatch uses the MRLC **Land-Cover-Native_conus_year_data** service. The [study list](scripts/study.py) defines this project's regional footprint. It is a selection of East Texas counties, not an official ecoregion boundary. Nearby land is included as map context.

The service returns a 3,000 × 5,000 sample grid in CONUS Albers equal area (EPSG:5070). Its 90 m spacing samples the 30 m product. Assignments use cell centers and [2023 Census cartographic boundaries](geography/README.md). Each cell represents 8,100 m². The map samples at 180 m for overviews and renders the full 90 m grid as you zoom in. The annual files in data/annual store two class indices per byte. Each five-year checkpoint is independent. Other files encode the exact differences from the preceding year using XOR. The browser decompresses gzip with DecompressionStream. Treat acreages as estimates. Small features, mixed pixels, seasonal water and classification changes affect results.

| Group | NLCD classes |
| --- | --- |
| Forest | 41, 42, 43 |
| Developed, including developed open space | 21, 22, 23, 24 |
| Open water | 11 |
| Wetlands, including woody wetlands | 90, 95 |
| Open land | 31, 52, 71, 81, 82 |

**Explore land transitions** splits open land into barren land (31), shrubland (52), grassland (71), pasture or hay (81) and cropland (82). A second 9 × 9 matrix preserves the original class at both endpoints. Only changes between the five map groups appear in the list. For example, shrubland to forest counts and shrubland to pasture stays within open land. The percentage beside each bar uses all changed acres as the denominator. The annual CSV column for the combined group is now named `open_land_acres`.

For each pair of snapshot years, the 5 × 5 matrix records the starting group by row and ending group by column. The diagonal represents retention. Off-diagonal row sums give gross loss and off-diagonal column sums give gross gain. A cell can change multiple times between endpoints. Water area alone says nothing about storage volume.

## Verification and reproducibility

Run `node --test` with Node.js 22 or later. Tests verify all 41 compressed grids, reconcile 27,060 county and regional comparisons, check that county totals sum to the regional series, and compare county percentages with 1,312 [MRLC Viewer](https://www.mrlc.gov/viewer/) county-year histograms. This validates aggregation against the same underlying product. It does not measure real-world classification accuracy.

For 31 comparable counties, mean absolute differences in area share range from 0.026 to 0.051 percentage points by group. **Orange County** has a 983 km² Census footprint versus about 905 km² in the reference. The separate Orange test verifies that most of this difference is open water across all 41 years. Pinewatch consistently uses the Census footprint, including for regional totals.

To regenerate the atlas, use Python 3.11 or later and curl. Allow roughly 800 MB for cached responses. The Census geometry is already included.

```sh
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python scripts/fetch.py
python scripts/build.py
python scripts/annual.py
python scripts/context.py
python scripts/history.py
python scripts/woods.py
python scripts/fetch_county_histograms.py
node --test
```

The data service can revise prior years. Compare [SHA-256 checksums](data/checksums.json) of the decoded class arrays before replacing the checked-in baseline. Remove cached years before requesting revised source data. To regenerate the comparison figure, install Matplotlib and run `python scripts/figure.py`.

Typography uses Manrope and IBM Plex Mono under their included SIL Open Font Licenses. All map colors and regional analysis are original to Pinewatch.

## Forest mix and road proximity

Select **Forest mix & road proximity** to compare the share of forest in evergreen (42), deciduous (41) and mixed (43) classes. The evergreen share of the whole study area uses all samples, including water. A species inventory would be needed for a pine-only estimate.

For each pair of dates, the panel counts gains into developed classes 21–24 and measures the fraction within 500 m of a road mapped at the earlier endpoint. The [Annual NLCD Impervious Descriptor](https://www.mrlc.gov/data/type/impervious-descriptor) supplies road class 1. Distances are Euclidean between 90 m sample centers across county lines. Narrow roads may be missed. This metric does not measure routing, legal access, or causation. Evergreen conversions and road proximity can overlap.

Run `python scripts/context.py` after building the atlas to regenerate `data/context.js`. This downloads eight additional descriptor layers and verifies the land-cover inputs against the atlas checksums before aggregating.

## Did the forest return?

Choose Forest and select **Trace forest history**. The panel follows the same grid locations through every annual map between the selected endpoints. It counts only locations classified as forest at the beginning. A loss requires at least two consecutive years outside the forest group. Each site enters the analysis once, starting in the first year of its first qualifying absence.

The endpoint measure counts those sites mapped as forest in both final years. It can include repeated losses. A separate ten-year measure selects only sites with ten years of follow-up after the first loss and checks for forest in years nine and ten. A location can pass this test and later leave the forest class again. The county comparison uses each county’s eligible area as its denominator. The one- and three-year alternatives change the minimum absence for the endpoint analysis only.

Across the 32 counties from 1985 to 2025, an estimated 3.84 million acres met the two-year absence rule. Of these, 51.8% mapped as forest in both 2024 and 2025. Those acres disappear from a comparison of endpoints alone. Maps cannot establish harvest, disturbance cause, permanent deforestation or ecological recovery. Adjacent annual classifications can have correlated errors. These sensitivity checks are not confidence intervals.

After downloading all 41 years, run `python scripts/history.py` to rebuild the histories. Input arrays must match the atlas checksums. Run `PYTHONPATH=scripts python -m unittest discover -s tests` for synthetic histories and `node --test` for the aggregate checks.

## Field notes

Open **Field notes** for seven short readings across East Texas. The atlas keeps historical evidence separate from satellite estimates.

- **1881** uses the original [C. S. Sargent pine survey](https://www2.census.gov/library/publications/decennial/1880/vol-09-forests/1880v9-10.pdf#page=23) in the US Census forest report. It depicts commercially important pine regions and cut timber. It cannot be used to measure old-growth acreage. Run `bash scripts/plate.sh` with Poppler, ImageMagick and GDAL to reproduce the regional excerpt. Twenty printed graticule intersections guide a second-order transformation to EPSG:5070. The historic map and place markers are approximate.
- **Then & now** pairs that survey with 2025 land cover for visual comparison only. It does not interpolate observations between 1881 and 1985. The current place names and gold orientation dot are modern annotations.
- **Lasting woods** uses two mutually exclusive masks. Forest covers samples always in classes 41–43, allowing changes among those classes. Woody wetland covers samples always in class 90. A switch between those groups fails both tests. Pale blue is 2025 water. The unmarked background includes all remaining locations. Run `python scripts/woods.py` after fetching all 41 annual rasters. The display uses 180 m spacing and county figures use 90 m samples. Continuous classification cannot establish stand age, absence of logging or old-growth status.

Photograph of the Kirby Nature Trail cypress slough by Scott Sharaga, [National Park Service, Big Thicket National Preserve](https://www.nps.gov/bith/planyourvisit/turkey-creek-unit.htm). Historical and ecological sources are linked from the individual notes. The [Forest Service's Boykin Springs account](https://www.fs.usda.gov/sites/nfs/files/r08/texas/publication/FEIS%20%28Appendix%20F%2C%20Page%2016%20thru%20End%29.pdf#page=16) is a dated description, not a surveyed boundary of the remaining old growth.

