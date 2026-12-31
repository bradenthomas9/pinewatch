#!/usr/bin/env bash
# Register the printed meridians and parallels of the 1881 Sargent plate.
set -euo pipefail
cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
curl -fsSL https://www2.census.gov/library/publications/decennial/1880/vol-09-forests/1880v9-10.pdf -o "$tmp/map.pdf"
pdftoppm -f 23 -l 23 -singlefile -scale-to 4900 -gray "$tmp/map.pdf" "$tmp/map"
convert "$tmp/map.pgm" -rotate 90 -crop 1370x1510+3325+880 +repage -resize 1100 -depth 8 "$tmp/plate.tif"
gdal_translate -q -a_srs EPSG:4326 \
  -gcp 50 97 -96 34 -gcp 257 88 -95 34 -gcp 462 77 -94 34 -gcp 668 62 -93 34 \
  -gcp 59 346 -96 33 -gcp 268 337 -95 33 -gcp 474 325 -94 33 -gcp 681 314 -93 33 \
  -gcp 68 598 -96 32 -gcp 279 588 -95 32 -gcp 486 576 -94 32 -gcp 696 565 -93 32 \
  -gcp 77 834 -96 31 -gcp 289 825 -95 31 -gcp 499 813 -94 31 -gcp 711 800 -93 31 \
  -gcp 85 1074 -96 30 -gcp 300 1064 -95 30 -gcp 513 1054 -94 30 -gcp 726 1039 -93 30 \
  "$tmp/plate.tif" "$tmp/gcp.tif"
gdalwarp -q -order 2 -t_srs EPSG:5070 -te -13605 742305 256395 1192305 -ts 810 1350 -r bilinear "$tmp/gcp.tif" "$tmp/output.tif"
convert "$tmp/output.tif" -quality 87 data/sargent.jpg
