"""Make the fixed 1985–2025 continuity plate from all annual classifications."""
import hashlib
import json
import numpy as np
from PIL import Image
from rasterio.features import rasterize
from rasterio.transform import from_origin
from build import counties, read, OUT, X, Y, WIDTH, HEIGHT, STEP, LOOKUP


def main():
    zones = rasterize(
        [(g, i + 1) for i, (_, g) in enumerate(counties.values())],
        out_shape=(HEIGHT, WIDTH), transform=from_origin(X, Y, STEP, STEP),
        dtype="uint8",
    )
    checks = json.loads((OUT / "checksums.json").read_text())
    forest = np.ones(zones.shape, dtype=bool)
    wet = forest.copy()
    for year in range(1985, 2026):
        raw = read(year)
        if hashlib.sha256(raw.tobytes()).hexdigest() != checks[str(year)]:
            raise ValueError(f"New data for {year}. Rebuild the atlas first.")
        forest &= LOOKUP[raw] == 0
        wet &= raw == 90

    def counts(mask):
        values = np.bincount(zones[mask], minlength=len(counties) + 1)
        values[0] = values[1:].sum()
        return values.tolist()

    data = dict(forest=counts(forest), wet=counts(wet))
    (OUT / "woods.js").write_text("window.WOODS=" + json.dumps(data) + ";\n")
    # Indexed PNG for display. Separate dry forest and woody wetland signals.
    cells = np.zeros(zones.shape, dtype=np.uint8)
    cells[raw == 11] = 1
    cells[forest] = 2
    cells[wet] = 3
    image = Image.fromarray(cells[1::2, 1::2])
    image.putpalette([234,227,204, 151,182,183, 33,85,60, 27,127,132])
    image.save(OUT / "woods.png", bits=2)


if __name__ == "__main__":
    main()
