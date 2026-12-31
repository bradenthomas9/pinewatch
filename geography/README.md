# East Texas county boundaries

`east-texas-counties.geojson` contains 57 Texas counties from the U.S. Census Bureau 2023 Cartographic Boundary File, county 1:500,000, public U.S. government geographic data.

Source: https://www.census.gov/geographies/mapping-files/time-series/geo/cartographic-boundary.2023.html

Download: https://www2.census.gov/geo/tiger/GENZ2023/shp/cb_2023_us_county_500k.zip

Features have a five-character string `fips` and a `name` in properties, and the same FIPS as feature ID. Coordinates are WGS84 longitude/latitude, rounded to four decimal places. The 1:500,000 source is already generalized for thematic mapping. No independent simplification is applied, preserving shared boundaries.

The selection uses the area-weighted planar centroid of each source county in longitude/latitude, including holes and multipart polygons. Counties whose centroid is within longitude −96.5 to −93 and latitude 29.5 to 34 inclusive are included. Full county polygons are retained.

To regenerate with Python 3 and GDAL (ogr2ogr), download the ZIP above, then run:

    python geography/extract_counties.py /path/to/cb_2023_us_county_500k.zip
