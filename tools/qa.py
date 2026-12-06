"""Raster QA: render original and sharp sets in one grid each and compare
per icon. Sharpening should only add a little ink at corners and caps,
so big additions or any real loss of ink point at a broken conversion.

Usage: python qa.py <orig_dir> <sharp_dir> <out_json> [cell_px]
"""
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image


def grid_svg(files, cols, cell):
    rows = (len(files) + cols - 1) // cols
    W, H = cols * cell, rows * cell
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">',
           f'<rect width="{W}" height="{H}" fill="#fff"/>']
    s = cell / 256 * 0.8
    pad = cell * 0.1
    for i, f in enumerate(files):
        r, c = divmod(i, cols)
        body = re.search(r"<svg[^>]*>(.*)</svg>", f.read_text(), re.S).group(1)
        out.append(f'<g transform="translate({c*cell+pad},{r*cell+pad}) scale({s})" fill="#000">{body}</g>')
    out.append("</svg>")
    return "\n".join(out), rows


def render(svg_text):
    with tempfile.TemporaryDirectory() as td:
        p = Path(td) / "g.svg"
        p.write_text(svg_text)
        png = Path(td) / "g.png"
        subprocess.run(["rsvg-convert", str(p), "-o", str(png)], check=True)
        return np.array(Image.open(png).convert("L")) < 128


def main():
    od, sd, out = Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3])
    cell = int(sys.argv[4]) if len(sys.argv) > 4 else 96
    names = sorted(p.name for p in od.glob("*.svg"))
    cols = 40
    go, rows = grid_svg([od / n for n in names], cols, cell)
    gs, _ = grid_svg([sd / n for n in names], cols, cell)
    A, B = render(go), render(gs)
    res = {}
    for i, n in enumerate(names):
        r, c = divmod(i, cols)
        a = A[r*cell:(r+1)*cell, c*cell:(c+1)*cell]
        b = B[r*cell:(r+1)*cell, c*cell:(c+1)*cell]
        ink = max(int(a.sum()), 1)
        res[n] = {
            "ink": ink,
            "added": round(float((b & ~a).sum()) / ink, 4),
            "removed": round(float((a & ~b).sum()) / ink, 4),
        }
    out.write_text(json.dumps(res, indent=0))
    added = np.array([v["added"] for v in res.values()])
    removed = np.array([v["removed"] for v in res.values()])
    print(out.name, "icons", len(res), "added p50/p95/max", np.percentile(added, 50).round(3),
          np.percentile(added, 95).round(3), added.max().round(3),
          "removed p95/max", np.percentile(removed, 95).round(3), removed.max().round(3))


if __name__ == "__main__":
    main()
