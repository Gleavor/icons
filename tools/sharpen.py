"""Turn Phosphor's rounded geometry into a sharp style.

Phosphor ships every icon as a filled outline (the stroke is already
expanded), so there is no stroke-linejoin to flip. This script works on
the outline itself:

* small circular arcs that are fillets (rounded joins and rounded
  corners) become a miter corner at the intersection of their tangents;
* half-circle arcs with the radius of half the stroke (round caps)
  become square caps that reach just as far;
* small solid dots (a subpath that is one small circle) become squares;
* bigger arcs, full circles and rings stay as they are.

Usage: python sharpen.py <src_dir> <dst_dir> <weight>
"""
import math
import re
import sys
from pathlib import Path as FsPath

from svgpathtools import Arc, Line, Path, parse_path

# half the stroke width per weight, on Phosphor's 256 grid
HALF_STROKE = {"thin": 4, "light": 6, "regular": 8, "bold": 12, "fill": 8, "duotone": 8}
# centre-line radius Phosphor uses for rounded corners
CORNER_RC = 16
# how far a miter corner may reach from the arc ends, in half-strokes
MITER_LIMIT = 2.5
# radius Phosphor uses for its standalone dots (the dot of an "i", etc.)
DOT_R = {"thin": 8, "light": 10, "regular": 12, "bold": 16, "fill": 12, "duotone": 12}


def circle_info(segs):
    """If segs form a single circle, return (center, r, orientation)."""
    if not segs or not all(isinstance(s, Arc) for s in segs):
        return None
    r = segs[0].radius.real
    if any(abs(s.radius.real - r) > 0.5 or abs(s.radius.imag - r) > 0.5 for s in segs):
        return None
    c = segs[0].center
    if any(abs(s.center - c) > 0.5 for s in segs):
        return None
    total = sum(s.delta for s in segs)
    if abs(abs(total) - 360) > 2:
        return None
    return c, r, (1 if total > 0 else -1)


def square_for(c, r, orient):
    h = 0.9 * r  # side 1.8r: about the same visual weight as the dot
    pts = [c + complex(-h, -h), c + complex(h, -h), c + complex(h, h), c + complex(-h, h)]
    if orient < 0:
        pts = pts[::-1]
    return [Line(pts[i], pts[(i + 1) % 4]) for i in range(4)]


def is_stroke_curve(seg, prev, nxt, all_arcs, half):
    """True when the arc is one edge of a curved stroke rather than a
    rounded corner: another arc shares its centre with a radius one
    stroke width away (the other edge of the same stroke). Plain 90
    degree corners between straight lines still count as corners, so
    rounded rectangles become square."""
    c, r = seg.center, seg.radius.real
    partners = [
        a for a in all_arcs
        if a is not seg and abs(a.center - c) < 2.0 and abs(abs(a.radius.real - r) - 2 * half) < 1.5
    ]
    if not partners:
        return False
    # radius of the stroke's centre line at this bend
    rc = (r + partners[0].radius.real) / 2
    straight_sides = isinstance(prev, (Line, type(None))) and isinstance(nxt, (Line, type(None)))
    corner = straight_sides and rc <= CORNER_RC + 0.5
    return not corner


def sharpen_subpath(sub, weight, stats, all_arcs=()):
    half = HALF_STROKE[weight]
    # Phosphor rounds its corners with a radius of 8 on the centre line,
    # so the outer edge of a corner has radius 8 + half the stroke
    rmax = max(half * 2, half + CORNER_RC + 0.5)
    segs = list(sub)
    if not segs:
        return segs
    info = circle_info(segs)
    if info is not None:
        c, r, orient = info
        if r <= DOT_R[weight] + 0.5:
            stats["dots"] += 1
            return square_for(c, r, orient)
        stats["circles_kept"] += 1
        return segs
    if all(isinstance(s, Arc) for s in segs):
        stats["arc_only_kept"] += 1
        return segs
    out = []
    n = len(segs)
    closed = abs(segs[0].start - segs[-1].end) < 1e-6
    for i, seg in enumerate(segs):
        if not isinstance(seg, Arc):
            out.append(seg)
            continue
        rx, ry = seg.radius.real, seg.radius.imag
        d = abs(seg.delta)
        if abs(rx - ry) > 0.5 or rx > rmax or d > 200:
            out.append(seg)
            continue
        r = rx
        prev = segs[i - 1] if (i > 0 or closed) else None
        nxt = segs[(i + 1) % n] if (i < n - 1 or closed) else None
        cap = d >= 160 and abs(r - half) <= 1.5
        if not cap:
            if is_stroke_curve(seg, prev, nxt, all_arcs, half):
                stats["curves_kept"] += 1
                out.append(seg)
                continue
            curvy = lambda x: x is not None and not isinstance(x, (Line, Arc))
            if (curvy(prev) or curvy(nxt)) and r > half + 1.5:
                stats["curves_kept"] += 1
                out.append(seg)
                continue
        t0, t1 = seg.unit_tangent(0), seg.unit_tangent(1)
        if d < 160:
            k = r * math.tan(math.radians(d) / 2)
            limit = max(r, MITER_LIMIT * half)
            if k <= limit:
                corner = seg.start + t0 * k
                out += [Line(seg.start, corner), Line(corner, seg.end)]
                stats["joins"] += 1
            else:
                # very acute angle: a full miter would be a long spike,
                # so cut it flat (like stroke-miterlimit does)
                m = limit
                a, b = seg.start + t0 * m, seg.end - t1 * m
                out += [Line(seg.start, a), Line(a, b), Line(b, seg.end)]
                stats["clipped"] += 1
        elif abs(r - half) <= 1.5:
            a = seg.start + t0 * r
            b = seg.end - t1 * r
            out += [Line(seg.start, a), Line(a, b), Line(b, seg.end)]
            stats["caps"] += 1
        else:
            out.append(seg)
    return out


def fmt(z):
    return f"{round(z.real, 2):g},{round(z.imag, 2):g}"


def to_d(segs, closed):
    """Compact absolute path data (M/L/A/C/Q), rounded to 2 decimals."""
    if not segs:
        return ""
    parts = [f"M{fmt(segs[0].start)}"]
    for s in segs:
        if isinstance(s, Line):
            parts.append(f"L{fmt(s.end)}")
        elif isinstance(s, Arc):
            parts.append(
                f"A{round(s.radius.real, 2):g},{round(s.radius.imag, 2):g},{s.rotation:g},"
                f"{int(s.large_arc)},{int(s.sweep)},{fmt(s.end)}"
            )
        elif len(s.bpoints()) == 4:
            _, c1, c2, e = s.bpoints()
            parts.append(f"C{fmt(c1)},{fmt(c2)},{fmt(e)}")
        else:
            _, c1, e = s.bpoints()
            parts.append(f"Q{fmt(c1)},{fmt(e)}")
    if closed:
        parts.append("Z")
    return "".join(parts)


def safe_parse(d):
    try:
        return parse_path(d)
    except AssertionError:
        # a zero-length arc trips svgpathtools; normalise with svgelements first
        from svgelements import Path as EPath, Arc as EArc
        ep = EPath(d)
        keep = [seg for seg in ep if not (isinstance(seg, EArc) and seg.start == seg.end)]
        return parse_path(EPath(*keep).d())


def sharpen_d(d, weight, stats):
    path = safe_parse(d)
    all_arcs = [x for x in path if isinstance(x, Arc)]
    out = []
    for sub in path.continuous_subpaths():
        segs = sharpen_subpath(sub, weight, stats, all_arcs)
        # drop zero-length lines left by corners that were already sharp
        segs = [s for s in segs if not (isinstance(s, Line) and abs(s.end - s.start) < 1e-6)]
        out.append(to_d(segs, sub.isclosed() or abs(sub.start - sub.end) < 1e-6))
    return "".join(out)


def sharpen_svg(svg_text, weight, stats):
    return re.sub(r'd="([^"]+)"', lambda m: 'd="' + sharpen_d(m.group(1), weight, stats) + '"', svg_text)


def main():
    src, dst, weight = FsPath(sys.argv[1]), FsPath(sys.argv[2]), sys.argv[3]
    dst.mkdir(parents=True, exist_ok=True)
    stats = {"joins": 0, "clipped": 0, "caps": 0, "curves_kept": 0, "dots": 0, "circles_kept": 0, "arc_only_kept": 0}
    errors = []
    for f in sorted(src.glob("*.svg")):
        try:
            (dst / f.name).write_text(sharpen_svg(f.read_text(), weight, stats))
        except Exception as e:
            errors.append((f.name, repr(e)))
            (dst / f.name).write_text(f.read_text())  # keep the original
    print(weight, stats, "errors:", len(errors))
    for name, e in errors:
        print("   ", name, e)


if __name__ == "__main__":
    main()
