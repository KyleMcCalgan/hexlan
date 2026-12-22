"""PILOT: the timber tile rebuilt from references/timber.png (MODELLING-BRIEF.md). Awaiting approval.

    blender --background --factory-startup --python scripts/blender/timber_pilot.py -- [--layout contract]
            [--render build/pilot/renders]

Writes to build/pilot/ only; public/assets/terrain/timber.glb and terrain.py are untouched until approval.
Two layouts share the same parts:
  contract   the candidate. Same composition, turned about 15 degrees and with narrower trees, so that the
             token, roads and towns have the room the README contract asks for.
  reference  positions and sizes measured off the sheet. A likeness study: it breaks the contract.
"""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import lib  # noqa: E402
from lib import PLATEAU, Model, Part, lerp, pol  # noqa: E402
from palette import MATERIALS  # noqa: E402

# Colours sampled from the reference. They move to palette.py if the pilot is approved.
MUTE = 0.25  # how far tile colours are pulled towards grey, so that roads, houses and cities stand out


def muted(colours: dict) -> dict:
    """The same materials with softer colours. The gold rim and the slab's side keep theirs."""
    out = {}
    for name, (rgb, rough, extra) in colours.items():
        c = [(rgb >> s) & 255 for s in (16, 8, 0)]
        grey = 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]
        k = 0.0 if name in ("Tile_Rim", "Tile_Rim_Low", "Tile_Wall") else MUTE
        r, g, b = (round(v + (grey - v) * k) for v in c)
        out[name] = (r << 16 | g << 8 | b, rough, extra)
    return out


MATERIALS.update(muted({
    # The frame is a muted gold (owner, 2026-12-22): the soft AgX look, baked in so the rest can stay vivid.
    "Tile_Rim": (0xDAC668, 0.4, {}),
    "Tile_Rim_Low": (0xD09E3E, 0.5, {}),
    "Tile_Wall": (0xE2B784, 0.8, {}),
    "Tile_Pad": (0xFFCB85, 0.9, {}),
    "TimberP_Ground": (0x05765A, 0.9, {}),
    "TimberP_Leaf_Top": (0x1BB480, 0.7, {}),
    "TimberP_Leaf_Mid": (0x0E9468, 0.7, {}),
    "TimberP_Leaf_Low": (0x077D58, 0.7, {}),
    "TimberP_Bark": (0xC26A2A, 0.8, {}),
    "TimberP_Cut": (0xFFB65C, 0.8, {}),
    "TimberP_Cut_Ring": (0xE99F52, 0.8, {}),
}))

GROUND = PLATEAU - 0.02  # the lawn is sunk a little, so rim, pad, roads and token share one level
REF_SLAB = 0.27  # visible slab thickness on the sheet; the contract tile goes on down to z = 0

LAYOUTS = {
    # trees: x, y, radius, height, segments;  logs: centre, axis angle;  stump: centre, radius
    "contract": {
        "pad": ((0.0, 0.0), 0.405),
        "trees": [(*pol(0.615, 107).xy, 0.163, 0.54, 20), (*pol(0.605, 163).xy, 0.153, 0.44, 18), (*pol(0.605, 49).xy, 0.153, 0.44, 18)],
        "logs": (tuple(pol(0.612, 240).xy), -30.0, 0.41, 0.072),
        "stump": ((*pol(0.61, 309).xy,), 0.150),
    },
    "reference": {
        "pad": ((0.0, -0.115), 0.354),
        "trees": [(0.0, 0.50, 0.290, 0.74, 20), (-0.47, 0.30, 0.235, 0.58, 18), (0.47, 0.30, 0.235, 0.58, 18)],
        "logs": ((-0.43, -0.43), -45.0, 0.42, 0.076),
        "stump": ((0.445, -0.47), 0.19),
    },
}


def outline(ap: float, rc: float, k: int = 3) -> list[tuple[float, float]]:
    """Pointy-top hexagon of apothem `ap` with corners rounded to radius `rc`, counter-clockwise."""
    pts = []
    for c in range(6):
        mid = 90 + 60 * c
        centre = pol((ap - rc) / math.cos(math.radians(30)), mid)
        pts += [tuple((centre + pol(rc, mid - 30 + 60 * i / k)).xy) for i in range(k + 1)]
    return pts


def slab(m: Model, pad_at, pad_r, key: str = "Timber", ground: str = "TimberP_Ground", pad_mat: str = "Tile_Pad") -> None:
    """The body every terrain would share: sand wall, gold bead rim, sunk lawn and the token pad."""
    def ring(part, ap, z, s):
        return [part.v(Vector((x, y, z)), s) for x, y in outline(ap, max(0.004, 0.09 - (0.862 - ap)))]

    wall = Part("Tile_Wall", "Tile_Wall", smooth=False, jitter=0.0, recalc=False)
    wall.loft([ring(wall, 0.856, 0.0, 0.7), ring(wall, 0.862, 0.40, 0.94), ring(wall, 0.862, 0.625, 1.0)])
    m.add(wall)

    rim = Part("Tile_Rim", "Tile_Rim", smooth=True, jitter=0.0, recalc=False)
    bead = ((0.862, 0.620, 0.86), (0.859, 0.648, 0.94), (0.841, 0.667, 1.0), (0.816, 0.667, 1.0), (0.797, 0.648, 0.92), (0.792, 0.636, 0.84))
    rim.loft([ring(rim, ap, z, s) for ap, z, s in bead[1:5]])
    m.add(rim)
    under = Part("Tile_Rim_Low", "Tile_Rim_Low", smooth=True, jitter=0.0, recalc=False)  # the bead's orange feet
    for pair in (bead[:2], bead[4:]):
        under.loft([ring(under, ap, z, 1.0) for ap, z, _ in pair])
    m.add(under)

    lawn = Part(f"{key}_Ground", ground, smooth=False, jitter=0.0, recalc=False)
    c = Vector((pad_at[0], pad_at[1], 0))
    outer, hole = ring(lawn, 0.792, GROUND, 1.0), lawn.ring(c, GROUND, pad_r, pad_r, 36, 0, 1.0)
    edges = [lawn.bm.edges.new((r[i], r[(i + 1) % len(r)])) for r in (outer, hole) for i in range(len(r))]
    bmesh.ops.triangle_fill(lawn.bm, use_beauty=True, edges=edges, normal=(0, 0, 1))
    for f in lawn.bm.faces:
        f.normal_update()
        if f.normal.z < 0:
            f.normal_flip()
    m.add(lawn)

    pad = Part("Token_Pad", pad_mat, smooth=False, jitter=0.0, recalc=False)
    low = pad.ring(c, GROUND, pad_r, pad_r, 36, 0, 0.93)
    top = pad.ring(c, PLATEAU, pad_r - 0.012, pad_r - 0.012, 36, 0, 1.0)
    pad.loft([low, top])
    pad.cap(top)
    m.add(pad)


def tree(parts: list[Part], x, y, r, h, n) -> None:
    """Three stacked, soft-lipped skirts. Fractions are measured off the front view."""
    c = Vector((x, y, GROUND))
    #        lip radius, lip height, radius and height where the skirt goes under the next one
    tiers = ((1.0, 0.04, 0.56, 0.38), (0.89, 0.32, 0.38, 0.62), (0.70, 0.57, 0.0, 1.0))
    for part, (lip, z, r_top, z_top) in zip(parts, tiers):
        R, zl, t = r * lip, h * z, 0.055 * h
        prof = [(R * 0.62, zl + t * 0.3, 0.62), (R * 0.95, zl - t * 0.35, 0.78), (R, zl + t * 0.25, 0.92), (R * 0.93, zl + t * 1.15, 1.0)]
        if r_top:
            prof.append((r * r_top, h * z_top, 0.86))
        else:
            prof.append((R * 0.13, h * 0.965, 1.0))
        rings = [part.ring(c, pz, pr, pr, n, 0, s) for pr, pz, s in prof]
        part.loft(rings)
        if not r_top:
            apex = part.v(c + Vector((0, 0, h)), 1.0)
            for i in range(n):
                part.f([rings[-1][i], rings[-1][(i + 1) % n], apex])


def log(bark: Part, cut: Part, c: Vector, axis_deg: float, length: float, r: float, n: int = 14) -> None:
    axis = pol(1.0, axis_deg)
    side = Vector((-axis.y, axis.x, 0))
    def loop(part, d, rad, s_low, s_high):
        out = []
        for i in range(n):
            a = 2 * math.pi * i / n
            out.append(part.v(c + axis * d + (side * math.cos(a) + Vector((0, 0, 1)) * math.sin(a)) * rad, lerp(s_low, s_high, (math.sin(a) + 1) / 2)))
        return out
    h = length / 2
    prof = ((-h, 0.84), (-h + 0.012, 1.0), (h - 0.012, 1.0), (h, 0.84))
    bark.loft([loop(bark, d, r * k, 0.72, 1.0) for d, k in prof])
    for sgn in (-1, 1):  # sawn faces
        cut.cap(loop(cut, sgn * h, r * 0.84, 1.0, 1.0), sgn > 0)


def stump(bark: Part, cut: Part, dark: Part, c: Vector, r: float, flares: int = 8) -> None:
    n = flares * 4
    top_r, h = r * 0.78, r * 0.68
    def loop(rad, z, amp, s):
        out = []
        for i in range(n):
            a = 2 * math.pi * i / n
            wave = math.cos(flares * a)
            out.append(bark.v(c + Vector((math.cos(a), math.sin(a), 0)) * rad * (1 - amp + amp * wave) + Vector((0, 0, z)), s * (0.93 + 0.07 * wave)))
        return out
    bark.loft([loop(r, 0.0, 0.05, 0.78), loop(r * 0.97, h * 0.25, 0.045, 0.88), loop(top_r * 1.05, h * 0.86, 0.015, 1.0), loop(top_r * 0.94, h, 0.0, 1.0)])
    k, R = 20, top_r * 0.94
    bands = ((1.0, 0.70, cut), (0.70, 0.60, dark), (0.60, 0.34, cut), (0.34, 0.24, dark))
    for a, b, part in bands:
        part.loft([part.ring(c, h, R * a, R * a, k, 0, 1.0), part.ring(c, h, R * b, R * b, k, 0, 1.0)])
    cut.cap(cut.ring(c, h, R * 0.24, R * 0.24, k, 0, 1.0))


def build(name: str) -> tuple[Model, dict]:
    spec = LAYOUTS[name]
    m = Model("Tile_timber")
    slab(m, *spec["pad"])
    leaf = [Part(f"Timber_Leaf_{k}", f"TimberP_Leaf_{k}", smooth=True, jitter=0.0, recalc=False) for k in ("Low", "Mid", "Top")]
    for t in spec["trees"]:
        tree(leaf, *t)
    bark = Part("Timber_Bark", "TimberP_Bark", smooth=True, jitter=0.0, recalc=False)
    cut = Part("Timber_Cut", "TimberP_Cut", jitter=0.0, recalc=False)
    dark = Part("Timber_Cut_Ring", "TimberP_Cut_Ring", jitter=0.0, recalc=False)
    (lx, ly), axis, length, r = spec["logs"]
    along, across = pol(1.0, axis), pol(1.0, axis + 90)
    for s in (-1, 1):
        log(bark, cut, Vector((lx, ly, GROUND + r - 0.006)) + across * (s * r * 1.04) + along * (s * 0.018), axis, length, r)
    (sx, sy), sr = spec["stump"]
    stump(bark, cut, dark, Vector((sx, sy, GROUND)), sr)
    for p in (*leaf, bark, cut, dark):
        m.add(p)
    report = lib.validate_tile(m, f"timber ({name})")
    # Stricter than the contract: the road's bed is 0.094 wide each side of the edge, not 0.066.
    worst = max(max(v.x * math.cos(a) + v.y * math.sin(a) for a in (math.radians(60 * k) for k in range(6)))
                for ob, v in m.vertices() if ob.name.startswith("Timber_") and ob.name != "Timber_Ground")
    report["props_to_road_bed"] = round(math.sqrt(3) / 2 - 0.09375 - worst, 3)
    report["per_part"] = {}
    for ob in m.objects:
        ob.data.calc_loop_triangles()
        report["per_part"][ob.name] = len(ob.data.loop_triangles)
    return m, report


# ----------------------------------------------------------------------------- the reference's four views
# elevation, azimuth: read off the squash of the clearing in each panel (top is drawn straight down for the
# hexagon but tilted for the trees; 78 degrees is the compromise). `px` is the panel's scale, `at` its centre.
VIEWS = {"top": (78, 0, 263, (316, 300)), "front": (29, 0, 285, (939, 372)), "right": (29, 90, 285, (319, 942 - 627)), "threequarter": (48, 0, 271, (940, 925 - 627))}


def render_views(out: Path, tag: str) -> None:
    out.mkdir(parents=True, exist_ok=True)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.samples, sc.cycles.use_denoising = 24, True
    sc.render.threads_mode, sc.render.threads = "FIXED", 3  # the two layouts render side by side
    sc.render.resolution_x = sc.render.resolution_y = 627
    sc.render.film_transparent = True
    sc.view_settings.view_transform = "Standard"  # the sheet is plain sRGB; the game uses AgX, shown in the mockups
    sc.world = bpy.data.worlds.new("Studio")
    bg = sc.world.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value, bg.inputs["Strength"].default_value = (1, 1, 1, 1), 0.62
    sun = bpy.data.lights.new("Key", "SUN")
    sun.energy, sun.angle = 1.5, math.radians(35)
    so = bpy.data.objects.new("Key", sun)
    sc.collection.objects.link(so)
    for mat in bpy.data.materials:  # studio only: a white room would grey the matte colours
        if not mat.name.startswith("Tile_Rim") and mat.node_tree and "Principled BSDF" in mat.node_tree.nodes:
            mat.node_tree.nodes["Principled BSDF"].inputs["Specular IOR Level"].default_value = 0.04
        elif mat.name.startswith("Tile_Rim"):
            mat.node_tree.nodes["Principled BSDF"].inputs["Specular IOR Level"].default_value = 0.6
    # Hide the slab below the sheet's thickness (on the board it is buried among neighbours).
    bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 0, PLATEAU - REF_SLAB))
    cutter = bpy.context.object
    cutter.is_holdout = True
    cutter.visible_diffuse = cutter.visible_glossy = cutter.visible_shadow = False
    cam_data = bpy.data.cameras.new("Cam")
    cam_data.type = "ORTHO"
    cam = bpy.data.objects.new("Cam", cam_data)
    sc.collection.objects.link(cam)
    sc.camera = cam
    for view, (el, az, px, at) in VIEWS.items():
        e, a = math.radians(el), math.radians(az)
        cam.location = Vector((0, 0, PLATEAU)) + Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))) * 10
        lib._look_at(cam, Vector((0, 0, PLATEAU)))
        # the sheet lights every panel from above and behind the viewer
        so.location = Matrix.Rotation(a, 3, "Z") @ Vector((1, -7, 8))
        lib._look_at(so, Vector((0, 0, 0)))
        cam_data.ortho_scale = 627 / px
        cam_data.shift_x = -((at[0] % 627) - 313.5) / 627
        cam_data.shift_y = (at[1] - 313.5) / 627
        sc.render.filepath = str(out / f"{tag}_{view}.png")
        bpy.ops.render.render(write_still=True)


def main() -> None:
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    names = [argv[argv.index("--layout") + 1]] if "--layout" in argv else list(LAYOUTS)
    out = lib.BUILD / "pilot"
    bad = False
    for name in names:
        lib.reset_scene()
        m, report = build(name)
        print("PILOT_REPORT " + json.dumps(report))
        m.export(out / "raw" / name / "terrain" / "timber.glb")
        lib.save_blend(out / "blend" / f"timber-{name}.blend")
        if "--render" in argv:
            render_views(out / "renders", name)
        bad |= name == "contract" and bool(report["problems"])
    if bad:
        raise SystemExit(2)


if __name__ == "__main__":
    main()
