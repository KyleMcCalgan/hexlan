"""Player pieces: camp (tent), town (hall with tower) and road. The seat colour is the `Seat_Colour`
material, replaced per player at runtime; each piece also carries four small `Finial_0..3` shapes of which
the renderer keeps the one for the seat, so players differ by shape as well as by colour.

    blender --background --factory-startup --python scripts/blender/pieces.py [-- --render build/renders]

Origin at the base centre on the ground, +Y up in the viewer. Camp and town are real size (the renderer does
not scale them); the road is 1 unit long along X and is stretched to the edge length by the renderer.
"""
from __future__ import annotations

import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import lib  # noqa: E402
from lib import Model, Part, pol  # noqa: E402
from palette import SEAT_COLOURS  # noqa: E402


def finials(m: Model, dark: Part, c: Vector, scale: float = 1.0) -> None:
    """Four tiny finials in the seat colour (sphere, cube, diamond, cone) on a pole. The pole belongs to the
    piece's dark mesh, so a piece is only three or four meshes (fewer draw calls)."""
    dark.frustum(c, 0.07 * scale, 0.016 * scale, 0.013 * scale, n=5, s0=0.8, s1=1.0)
    top = c + Vector((0, 0, 0.07 * scale))
    r = 0.04 * scale
    p = Part("Finial_0", "Seat_Colour", smooth=True, jitter=0.0)
    p.blob(top + Vector((0, 0, r * 0.8)), r, r, r, sub=1, s0=0.85, s1=1.0)
    m.add(p)
    p = Part("Finial_1", "Seat_Colour", jitter=0.0)
    p.box(top, r * 1.5, r * 1.5, r * 1.5, rot=20, s0=0.85, s1=1.0)
    m.add(p)
    p = Part("Finial_2", "Seat_Colour", jitter=0.0)
    p.frustum(top + Vector((0, 0, r * 0.1)), r * 1.0, r * 1.0, 0.0, n=4, rot=0, s0=0.85, s1=1.0, caps=(False, False))
    p.frustum(top + Vector((0, 0, r * 0.1)), -r * 1.0, r * 1.0, 0.0, n=4, rot=0, s0=0.85, s1=0.7, caps=(False, False))
    m.add(p)
    p = Part("Finial_3", "Seat_Colour", jitter=0.0)
    p.frustum(top, r * 2.0, r * 1.15, 0.0, n=3, rot=90, s0=0.85, s1=1.0)
    m.add(p)


def base_plate(part: Part, r: float) -> None:
    part.frustum(Vector((0, 0, -0.02)), 0.055, r, r * 0.93, n=6, rot=0, s0=0.7, s1=1.0)


def build_camp() -> Model:
    m = Model("Piece_camp")
    dark = Part("Camp_Dark", "Piece_Roof", jitter=0.03)  # base plate, door and finial pole
    base_plate(dark, 0.145)
    hl, hw, h, z0 = 0.115, 0.095, 0.21, 0.035
    cloth = Part("Camp_Cloth", "Seat_Colour", jitter=0.03)
    b = [cloth.v(Vector((x, y, z0)), 0.75) for x, y in ((-hl, -hw), (hl, -hw), (hl, hw), (-hl, hw))]
    r0 = cloth.v(Vector((-hl * 0.55, 0, z0 + h)), 1.0)
    r1 = cloth.v(Vector((hl * 0.55, 0, z0 + h)), 1.0)
    cloth.f([b[0], b[1], r1, r0])
    cloth.f([b[2], b[3], r0, r1])
    cloth.f([b[3], b[0], r0])
    cloth.f([b[1], b[2], r1])
    m.add(cloth)
    k = 0.004
    pts = [Vector((hl + k, -0.045, z0)), Vector((hl + k, 0.045, z0)), Vector((hl - 0.012 + k, 0.0, z0 + 0.12))]
    dark.f([dark.v(p, 1.0) for p in pts])
    finials(m, dark, Vector((0, 0, z0 + h - 0.01)), 0.9)
    m.add(dark)
    return m


def build_town() -> Model:
    m = Model("Piece_town")
    dark = Part("Town_Dark", "Piece_Roof", jitter=0.03)  # base plate, doors and finial pole
    base_plate(dark, 0.17)
    z0 = 0.035
    wall = Part("Town_Walls", "Piece_Wall", jitter=0.03)
    wall.box(Vector((-0.045, 0.0, z0)), 0.27, 0.19, 0.15, s0=0.8, s1=1.0)
    wall.box(Vector((0.115, 0.0, z0)), 0.115, 0.115, 0.30, s0=0.8, s1=1.0)  # tower
    m.add(wall)
    roof = Part("Town_Roofs", "Seat_Colour", jitter=0.03)
    # gable roof over the hall (ridge along X) and a pyramid roof on the tower
    hx, hy, hz = 0.155, 0.12, z0 + 0.15
    cx = -0.045
    pts = [(cx - hx, -hy), (cx + hx, -hy), (cx + hx, hy), (cx - hx, hy)]
    v = [roof.v(Vector((x, y, hz - 0.005)), 0.78) for x, y in pts]
    ra = roof.v(Vector((cx - hx * 0.82, 0, hz + 0.105)), 1.0)
    rb = roof.v(Vector((cx + hx * 0.82, 0, hz + 0.105)), 1.0)
    roof.f([v[0], v[1], rb, ra])
    roof.f([v[2], v[3], ra, rb])
    roof.f([v[3], v[0], ra])
    roof.f([v[1], v[2], rb])
    roof.frustum(Vector((0.115, 0, z0 + 0.30 - 0.005)), 0.13, 0.095, 0.0, n=4, rot=45, s0=0.78, s1=1.0)
    m.add(roof)
    dark.box(Vector((-0.045, -0.0955, z0)), 0.06, 0.012, 0.085, s0=1.0, s1=1.0)
    dark.box(Vector((0.115, -0.059, z0 + 0.19)), 0.04, 0.012, 0.06, s0=1.0, s1=1.0)
    finials(m, dark, Vector((0.115, 0, z0 + 0.30 + 0.115)), 1.0)
    m.add(dark)
    return m


def build_road() -> Model:
    m = Model("Piece_road")
    bed = Part("Road_Bed", "Piece_Roof", jitter=0.03)
    bed.box(Vector((0, 0, -0.01)), 1.0, 0.15, 0.04, s0=0.75, s1=1.0, top_scale=0.94)
    m.add(bed)
    bar = Part("Road_Bar", "Seat_Colour", jitter=0.03)
    bar.box(Vector((0, 0, 0.03)), 0.94, 0.105, 0.045, s0=0.8, s1=1.0, top_scale=0.82)
    m.add(bar)
    return m


def main() -> None:
    args = lib.cli()
    reports = []
    builders = {"camp": build_camp, "town": build_town, "road": build_road}
    for key, fn in builders.items():
        lib.reset_scene()
        m = fn()
        reports.append({"model": key, "triangles": m.triangles(), "objects": [o.name for o in m.objects]})
        if not args.no_export:
            m.export(Path(args.out) / "pieces" / f"{key}.glb")
            lib.save_blend(Path(args.blend) / f"piece-{key}.blend")
    if args.render:
        lib.reset_scene()
        # a line-up of all pieces in all four seat colours (preview only; never exported)
        for i, seat in enumerate(SEAT_COLOURS):
            sm = lib.plain_material(f"Dbg_Seat{i}", seat, 0.6)
            for j, fn in enumerate((build_camp, build_town, build_road)):
                mod = fn()
                for ob in mod.objects:
                    keep = not ob.name.startswith("Finial_") or ob.name == f"Finial_{i}"
                    if not keep:
                        bpy.data.objects.remove(ob)
                        continue
                    for slot in ob.material_slots:
                        if slot.material.name == "Seat_Colour":
                            slot.material = sm
                mod.root.location = Vector((j * 0.55 - 0.55, i * 0.42 - 0.63, 0.0))
                if fn is build_road:
                    mod.root.scale = Vector((0.4, 1, 1))
        lib.add_floor(0xB9C7B0)
        lib.render_scene(args.render, "pieces", "game,top,close", args.res, target=Vector((0, -0.1, 0.05)), dist=3.6)
    print("PIECES_REPORT", reports)


main()
