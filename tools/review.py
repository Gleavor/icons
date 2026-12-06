"""Contact sheet of icon pairs (original grey, sharp yellow) for review.

Usage: python review.py <orig_dir> <sharp_dir> <out_png> name1,name2,...
"""
import re
import subprocess
import sys
from pathlib import Path

od, sd, out = Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3])
names = [n for n in sys.argv[4].split(",") if n]
COLS, CW, CH, ICON = 8, 200, 120, 72
rows = (len(names) + COLS - 1) // COLS
W, H = COLS * CW, rows * CH


def body(p):
    return re.search(r"<svg[^>]*>(.*)</svg>", p.read_text(), re.S).group(1)


svg = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}"><rect width="{W}" height="{H}" fill="#111"/>']
for i, n in enumerate(names):
    r, c = divmod(i, COLS)
    x, y = c * CW, r * CH
    s = ICON / 256
    svg.append(f'<g transform="translate({x+14},{y+8}) scale({s})" fill="#bbb" >{body(od / n)}</g>')
    svg.append(f'<g transform="translate({x+104},{y+8}) scale({s})" fill="#ffd24a" style="color:#ffd24a">{body(sd / n)}</g>')
    svg.append(f'<text x="{x+8}" y="{y+108}" fill="#888" font-family="sans-serif" font-size="12">{i}:{n[:-4][:24]}</text>')
svg.append("</svg>")
tmp = out.with_suffix(".svg")
tmp.write_text("".join(svg))
subprocess.run(["rsvg-convert", str(tmp), "-o", str(out)], check=True)
print(out)
