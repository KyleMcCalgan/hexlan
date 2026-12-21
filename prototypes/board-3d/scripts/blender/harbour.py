"""Harbour pieces: a timber pier and a lantern. The ratio (2 or 3) is shown by the number of lanterns.

    blender --background --factory-startup --python scripts/blender/harbour.py [-- --render build/renders]

Pier: 1.5 long along +X (the seaward direction, inner end at x = 0), 0.34 wide, deck top at y = 0 with
the posts reaching down to y = -1.0 so it stands in the water. Lantern: origin at its foot, 0.45 tall.
"""
from __future__ import annotations

import sys
from pathlib import Path

from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import lib  # noqa: E402
from lib import Model, Part  # noqa: E402

LENGTH, WIDTH = 1.5, 0.34


def build_pier() -> Model:
    m = Model("Harbour_pier")
    deck = Part("Pier_Deck", "Pier_Deck", jitter=0.05)
    n = 5
    pw = (WIDTH - 0.012 * (n - 1)) / n
    for i in range(n):
        y = -WIDTH / 2 + pw / 2 + i * (pw + 0.012)
        deck.box(Vector((LENGTH / 2, y, -0.045)), LENGTH, pw, 0.045, s0=0.85, s1=1.0, top_scale=0.97)
    m.add(deck)
    post = Part("Pier_Posts", "Pier_Post", jitter=0.04)
    beam = Part("Pier_Beams", "Pier_Post", jitter=0.04)
    for k in range(4):
        x = 0.2 + k * 0.36
        for side in (-1, 1):
            post.frustum(Vector((x, side * (WIDTH / 2 - 0.02), -1.0)), 1.0, 0.032, 0.028, n=6, s0=0.55, s1=0.95, caps=(True, True))
        beam.box(Vector((x, 0, -0.1)), 0.05, WIDTH + 0.03, 0.045, s0=0.8, s1=1.0)
    # mooring bollards at the seaward end
    for side in (-1, 1):
        post.frustum(Vector((LENGTH - 0.07, side * 0.11, 0.0)), 0.075, 0.032, 0.026, n=6, s0=0.8, s1=1.0)
    m.add(post)
    m.add(beam)
    return m


def build_lantern() -> Model:
    m = Model("Harbour_lantern")
    frame = Part("Lantern_Frame", "Lantern_Frame", jitter=0.03)
    frame.frustum(Vector((0, 0, 0)), 0.03, 0.07, 0.06, n=6, s0=0.8, s1=1.0)
    frame.frustum(Vector((0, 0, 0.03)), 0.29, 0.022, 0.018, n=6, s0=0.8, s1=1.0, caps=(False, True))
    frame.frustum(Vector((0, 0, 0.32)), 0.025, 0.065, 0.065, n=6, s0=0.8, s1=1.0)
    frame.frustum(Vector((0, 0, 0.45 - 0.005)), 0.075, 0.085, 0.0, n=6, s0=0.8, s1=1.0)  # roof cap
    m.add(frame)
    glass = Part("Lantern_Glass", "Lantern_Glass", jitter=0.0)
    glass.frustum(Vector((0, 0, 0.345)), 0.1, 0.052, 0.045, n=6, s0=1.0, s1=1.0, caps=(False, False))
    m.add(glass)
    return m


def main() -> None:
    args = lib.cli()
    reports = []
    for key, fn in (("pier", build_pier), ("lantern", build_lantern)):
        lib.reset_scene()
        m = fn()
        reports.append({"model": key, "triangles": m.triangles(), "objects": [o.name for o in m.objects]})
        if not args.no_export:
            m.export(Path(args.out) / "harbour" / f"{key}.glb")
            lib.save_blend(Path(args.blend) / f"harbour-{key}.blend")
        if args.render:
            lib.add_floor(0x6FB3C4, z=-0.45)
            if key == "pier":
                for i in range(2):  # preview of a 2:1 harbour: two lanterns on the seaward end
                    lamp = build_lantern()
                    lamp.root.location = Vector((1.36, (i - 0.5) * 0.2, 0.0))
            lib.render_scene(args.render, key, "game,low,top", args.res, target=Vector((0.75, 0, -0.1)), dist=3.2)
    print("HARBOUR_REPORT", reports)


main()
