"""Flag icons whose sharp outline reaches well past the original one."""
import re, sys, json
from pathlib import Path
from svgpathtools import parse_path
sys.path.insert(0, str(Path(__file__).parent))
from sharpen import safe_parse, HALF_STROKE

def bbox(f):
    xs0, xs1, ys0, ys1 = [], [], [], []
    for d in re.findall(r'd="([^"]+)"', f.read_text()):
        a, b, c, e = safe_parse(d).bbox()
        xs0.append(a); xs1.append(b); ys0.append(c); ys1.append(e)
    return min(xs0), max(xs1), min(ys0), max(ys1)

od, sd, w = Path(sys.argv[1]), Path(sys.argv[2]), sys.argv[3]
half = HALF_STROKE[w]
bad = []
for f in sorted(od.glob("*.svg")):
    o, s = bbox(f), bbox(sd / f.name)
    grow = max(o[0] - s[0], s[1] - o[1], o[2] - s[2], s[3] - o[3])
    outside = min(s[0], s[2]) < 0 or max(s[1], s[3]) > 256
    if grow > 1.5 * half or outside:
        bad.append((round(grow, 1), f.name, outside))
bad.sort(reverse=True)
print(w, "flagged", len(bad), bad[:12])
