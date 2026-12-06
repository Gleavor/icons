"""Sharp versions of Phosphor's raw files (editable strokes, the "SVG Raw"
download). Works on the stroke centre lines instead of the outlines:

* stroke-linecap round -> square, stroke-linejoin round -> miter;
* small arcs that round a corner of a centre line become a corner;
* <rect> corner radii up to 16 are removed;
* small solid dots (<circle> with no stroke) become squares.

Real curves, rings and circles stay round, as in tools/sharpen.py.

Usage: python sharpen_raw.py <phosphor raw dir> <out dir> <weight> [miterlimit]
"""
import math
import re
import sys
from pathlib import Path as FsPath

from svgpathtools import Arc, Line, Path, parse_path

sys.path.insert(0, str(FsPath(__file__).parent))
from sharpen import DOT_R, safe_parse, to_d  # noqa: E402

CORNER_RC = 16.5   # centre-line radius Phosphor uses for rounded corners, plus slack


def sharpen_centerline(d):
    path = safe_parse(d)
    out = []
    for sub in path.continuous_subpaths():
        segs = list(sub)
        n = len(segs)
        closed = abs(segs[0].start - segs[-1].end) < 1e-6
        new = []
        for i, seg in enumerate(segs):
            if not isinstance(seg, Arc):
                new.append(seg)
                continue
            r, d_ = seg.radius.real, abs(seg.delta)
            prev = segs[i - 1] if (i > 0 or closed) else None
            nxt = segs[(i + 1) % n] if (i < n - 1 or closed) else None
            straight = all(x is None or isinstance(x, Line) for x in (prev, nxt))
            if abs(seg.radius.real - seg.radius.imag) > 0.5 or r > CORNER_RC or d_ >= 160 or not straight:
                new.append(seg)
                continue
            corner = seg.start + seg.unit_tangent(0) * r * math.tan(math.radians(d_) / 2)
            new += [Line(seg.start, corner), Line(corner, seg.end)]
        new = [s for s in new if not (isinstance(s, Line) and abs(s.end - s.start) < 1e-6)]
        out.append(to_d(new, closed))
    return "".join(out)


def attr(tag, name):
    m = re.search(rf'\s{name}="([^"]*)"', tag)
    return m.group(1) if m else None


def sharpen_raw(svg, weight, miterlimit):
    def fix_tag(m):
        tag = m.group(0)
        name = m.group(1)
        if name == "rect" and attr(tag, "width") == "256" and attr(tag, "height") == "256" and attr(tag, "x") is None:
            return tag  # the invisible 256x256 frame
        if name == "circle" and attr(tag, "stroke") is None:
            r = float(attr(tag, "r"))
            if r <= DOT_R[weight] + 0.5:
                cx, cy, h = float(attr(tag, "cx")), float(attr(tag, "cy")), 0.9 * r
                extra = ""
                for a in ("opacity", "fill"):
                    v = attr(tag, a)
                    if v is not None:
                        extra += f' {a}="{v}"'
                return f'<rect x="{cx - h:g}" y="{cy - h:g}" width="{2 * h:g}" height="{2 * h:g}"{extra}/>'
            return tag
        if name == "rect":
            rx = attr(tag, "rx")
            if rx is not None and float(rx) <= CORNER_RC:
                tag = re.sub(r'\s(rx|ry)="[^"]*"', "", tag)
        if name == "path":
            d = attr(tag, "d")
            tag = tag.replace(f'd="{d}"', f'd="{sharpen_centerline(d)}"')
        tag = tag.replace('stroke-linecap="round"', 'stroke-linecap="square"')
        if 'stroke-linejoin="round"' in tag:
            tag = tag.replace('stroke-linejoin="round"', f'stroke-linejoin="miter" stroke-miterlimit="{miterlimit}"')
        return tag

    return re.sub(r"<(path|line|polyline|polygon|rect|circle|ellipse)\b[^>]*>", fix_tag, svg)


def main():
    src, dst, weight = FsPath(sys.argv[1]), FsPath(sys.argv[2]), sys.argv[3]
    miterlimit = sys.argv[4] if len(sys.argv) > 4 else "4"
    dst.mkdir(parents=True, exist_ok=True)
    errors = 0
    for f in sorted(src.glob("*.svg")):
        try:
            (dst / f.name).write_text(sharpen_raw(f.read_text(), weight, miterlimit))
        except Exception as e:  # keep the original and report
            errors += 1
            print("  error", f.name, repr(e))
            (dst / f.name).write_text(f.read_text())
    print(weight, "files:", len(list(src.glob('*.svg'))), "errors:", errors)


if __name__ == "__main__":
    main()
