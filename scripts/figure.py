"""Plot the same geographic window and class palette for both endpoint years."""

from pathlib import Path
import numpy as np
from PIL import Image
import matplotlib.pyplot as plt
from matplotlib.patches import Patch

root = Path(__file__).resolve().parents[1]
palette = {
    "Forest": ("#296041", [41, 42, 43]),
    "Developed": ("#f49966", [21, 22, 23, 24]),
    "Open water": ("#54a3cf", [11]),
    "Wetlands": ("#369287", [90, 95]),
    "Open land": ("#b8b778", [31, 52, 71, 81, 82]),
}
colors = np.zeros((256, 3), dtype=np.uint8)
for color, codes in palette.values():
    colors[codes] = list(bytes.fromhex(color[1:]))
fig, axes = plt.subplots(1, 2, figsize=(12, 5.8), facecolor="#112e29")
fig.subplots_adjust(left=0.024, right=0.976, top=0.855, bottom=0.12, wspace=0.018)
fig.text(
    0.025,
    0.91,
    "Pinewatch   /   Conroe and Lake Conroe",
    color="white",
    fontsize=18,
    weight="bold",
)
fig.text(
    0.975,
    0.917,
    "EAST TEXAS     •     USGS ANNUAL NLCD",
    ha="right",
    color="#b8ed93",
    fontsize=10,
)
for ax, year in zip(axes, (1985, 2025)):
    grid = np.asarray(Image.open(root / "data" / f"{year}.png"))
    ax.imshow(colors[grid[2015:2295, 155:525]], interpolation="nearest", aspect="equal")
    ax.set_axis_off()
    ax.text(
        0.035,
        0.875,
        str(year),
        color="white",
        weight="bold",
        fontsize=14,
        transform=ax.transAxes,
        bbox={"facecolor": "#112e29", "edgecolor": "none", "pad": 6},
    )
    ax.plot([330, 330 + 5 / 0.18], [262, 262], color="white", lw=2)
    ax.text(
        344,
        256,
        "5 km",
        color="white",
        fontsize=9,
        ha="center",
        bbox={"facecolor": "#112e29", "edgecolor": "none", "pad": 2},
    )
fig.legend(
    handles=[Patch(color=c, label=n) for n, (c, _) in palette.items()],
    loc="lower center",
    ncol=5,
    labelcolor="white",
    frameon=False,
    bbox_to_anchor=(0.5, 0.018),
)
fig.savefig(root / "docs" / "conroe.png", dpi=125)
