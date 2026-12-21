"""The six terrain tiles: timber, fleece, grain, clay, stone, barren.

    blender --background --factory-startup --python scripts/blender/terrain.py -- [--only timber,stone]
            [--render build/renders] [--views game,close,low,top]

Contract (README, src/board/TerrainRenderer.ts): origin at the tile centre on the ground, hexagon
circumradius 1 with a corner along the viewer's +Z, flat centre plateau at y = 0.66 with a clear radius
of 0.45 for the number token, everything inside the hex footprint, <= 2,500 triangles.

Layout language: six "bays" at the edge-normal angles (0, 60, ... degrees, radius about 0.6) hold the
decorations, so roads on the edges and camps on the corners always have room. The back half of a tile
(Blender +Y) holds the tall forms and the front half stays low, so a tall form never hides the token
from the default camera. Tiles are rotated in steps of 60 degrees by the renderer for variety.
"""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

from mathutils import Matrix, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import lib  # noqa: E402
from lib import PLATEAU, Model, Part, hash01, hex_radius, lerp, pol  # noqa: E402

ZB = PLATEAU - 0.03  # decorations start slightly sunk into the ground so nothing floats
N = 24
ANGLES = [90 + 360 * i / N for i in range(N)]


# ----------------------------------------------------------------------------- the common tile body
def strip(part: Part, a, b) -> None:
    """Faces between two rings, going outwards or downwards, facing out and up."""
    n = len(a)
    for i in range(n):
        j = (i + 1) % n
        part.f([a[i], b[i], b[j], a[j]])


def tile_body(m: Model, key: str, ground: str, edge: str, hfun, ring_shade=(1.0, 0.97, 0.93, 0.9)) -> None:
    """Plateau, rolling outer ground, chamfered rim and wall. `hfun(ring, angle)` gives the (small)
    height offset of rings 2 and 3, which is how each terrain gets its own gentle relief."""
    g = Part(f"{key.title()}_Ground", ground, jitter=0.035, recalc=False)
    centre = g.v(Vector((0, 0, PLATEAU)), ring_shade[0])
    r1 = [g.v(pol(0.47, a, PLATEAU), ring_shade[0]) for a in ANGLES]
    def mott(ring: int, a: float, base: float) -> float:  # soft mottling so the ground is not one flat wash
        return base * (1.0 + (hash01(a * 0.37, ring * 1.9) - 0.5) * 0.09)

    r2 = [g.v(pol(hex_radius(a, 0.64), a, PLATEAU + hfun(2, a)), mott(2, a, ring_shade[1])) for a in ANGLES]
    # corners stay flat: camps and towns stand there
    r3 = [g.v(pol(hex_radius(a, 0.82), a, PLATEAU + (0.0 if abs((a - 90) % 60) < 1e-6 else hfun(3, a))), mott(3, a, ring_shade[2])) for a in ANGLES]
    r4 = [g.v(pol(hex_radius(a, 0.945), a, PLATEAU - 0.005), mott(4, a, ring_shade[3])) for a in ANGLES]
    for i in range(N):
        g.f([centre, r1[i], r1[(i + 1) % N]])
    for a, b in ((r1, r2), (r2, r3), (r3, r4)):
        strip(g, a, b)
    m.add(g)

    # chamfer and upper wall in the darker edge colour: this is the fine groove between tiles
    e = Part(f"{key.title()}_Rim", edge, jitter=0.03, recalc=False)
    c0 = [e.v(pol(hex_radius(a, 0.945), a, PLATEAU - 0.005), 0.95) for a in ANGLES]
    c1 = [e.v(pol(hex_radius(a, 0.99), a, PLATEAU - 0.05), 0.9) for a in ANGLES]
    c2 = [e.v(pol(hex_radius(a, 0.985), a, 0.5), 0.82) for a in ANGLES]
    strip(e, c0, c1)
    strip(e, c1, c2)
    m.add(e)

    s = Part("Tile_Soil", "Soil", jitter=0.03, recalc=False)
    w0 = [s.v(pol(hex_radius(a, 0.985), a, 0.5), 0.9) for a in ANGLES]
    w1 = [s.v(pol(hex_radius(a, 0.975), a, 0.0), 0.7) for a in ANGLES]
    strip(s, w0, w1)
    m.add(s)


class Layout:
    """Collects decoration footprints so the contract can be checked."""

    def __init__(self, key: str):
        self.key, self.spots = key, []

    def spot(self, name: str, deg: float, rho: float, r: float, z: float = ZB) -> Vector:
        p = pol(rho, deg)
        self.spots.append({"n": name, "x": p.x, "y": p.y, "r": r})
        return Vector((p.x, p.y, z))

    def at(self, name: str, x: float, y: float, r: float, z: float = ZB) -> Vector:
        self.spots.append({"n": name, "x": x, "y": y, "r": r})
        return Vector((x, y, z))

    def problems(self) -> list[str]:
        return lib.check_spots(self.spots, self.key)


def tilt(deg: float, toward_deg: float) -> Matrix:
    d = pol(1, toward_deg)
    return Matrix.Rotation(math.radians(deg), 3, Vector((-d.y, d.x, 0)))


# ----------------------------------------------------------------------------- timber
def conifer(leaf: Part, trunk: Part, c: Vector, height: float, r: float, tiers: int, rot: float, sides: int = 6):
    th = height * 0.24
    trunk.frustum(c, th + 0.03, r * 0.24, r * 0.2, n=5, rot=rot, s0=0.75, s1=0.95)
    dz = (height - th) / (tiers + 0.9)
    for j in range(tiers):
        base = th + j * dz
        rj = r * (1 - 0.24 * j)
        leaf.frustum(
            c + Vector((0, 0, base)), dz * 1.95, rj, 0.0, n=sides, rot=rot + 21 * j,
            s0=0.6 + 0.03 * j, s1=1.0, caps=(j == 0, False),
        )


def build_timber() -> Layout:
    key, L = "timber", Layout("timber")
    m = Model("Tile_timber")
    tile_body(m, key, "Timber_Ground", "Timber_Edge", lambda ring, a: 0.012 * (hash01(a, ring) - 0.5) * 2)
    deep = Part("Timber_Trees", "Timber_Leaf", jitter=0.06)
    light = Part("Timber_Trees_Light", "Timber_Leaf_Light", jitter=0.06)
    trunk = Part("Timber_Trunks", "Timber_Trunk", jitter=0.03)
    conifer(deep, trunk, L.spot("tree_tall", 60, 0.62, 0.17), 0.74, 0.170, 4, 10, 7)
    conifer(deep, trunk, L.spot("tree_b", 120, 0.62, 0.16), 0.60, 0.160, 4, 35, 7)
    conifer(light, trunk, L.spot("tree_c", 0, 0.62, 0.15), 0.46, 0.150, 3, 5, 7)
    conifer(light, trunk, L.spot("tree_d", 180, 0.62, 0.14), 0.40, 0.140, 3, 50, 7)
    conifer(light, trunk, L.spot("tree_e", 90, 0.60, 0.09), 0.34, 0.090, 3, 20)
    conifer(light, trunk, L.spot("sapling", 240, 0.62, 0.10), 0.25, 0.100, 2, 0)
    bush = L.spot("bush", 300, 0.62, 0.12)
    deep.blob(bush + Vector((0, 0, 0.08)), 0.12, 0.12, 0.10, sub=1, seed=3, jit=0.08, s0=0.65, s1=1.0)
    stump = L.spot("stump", 270, 0.60, 0.07)
    trunk.frustum(stump, 0.09, 0.065, 0.055, n=6, s0=0.8, s1=1.0)
    for p in (deep, light, trunk):
        m.add(p)
    return finish(m, L, key)


# ----------------------------------------------------------------------------- fleece
def wool_cloud(part: Part, c: Vector, r: float, h: float, seed: float) -> None:
    part.blob(c + Vector((0, 0, h * 0.5)), r * 0.78, r * 0.7, h * 0.52, sub=1, seed=seed, jit=0.05, s0=0.74, s1=1.0)
    for i in range(4):
        a = seed * 40 + i * 90
        o = pol(r * 0.5, a)
        part.blob(
            c + Vector((o.x, o.y, h * (0.34 + 0.06 * (i % 2)))), r * 0.46, r * 0.46, h * 0.38,
            sub=1, seed=seed + i, jit=0.06, s0=0.76, s1=1.0,
        )


def build_fleece() -> Layout:
    key, L = "fleece", Layout("fleece")
    m = Model("Tile_fleece")
    tile_body(
        m, key, "Fleece_Ground", "Fleece_Edge",
        lambda ring, a: (0.024 if ring == 2 else 0.03) * math.sin(math.radians(a * 2.0 + 30)),
        ring_shade=(1.0, 0.98, 0.95, 0.92),
    )
    wool = Part("Fleece_Wool", "Fleece_Wool", smooth=True, jitter=0.02)
    wool_cloud(wool, L.spot("cloud_tall", 60, 0.62, 0.17), 0.18, 0.36, 1)
    wool_cloud(wool, L.spot("cloud_b", 180, 0.62, 0.16), 0.16, 0.28, 2)
    wool_cloud(wool, L.spot("cloud_c", 300, 0.62, 0.13), 0.13, 0.20, 3)
    wool_cloud(wool, L.spot("cloud_d", 90, 0.58, 0.10), 0.10, 0.17, 4)
    wood = Part("Fleece_Crook", "Wood", jitter=0.03)
    # shepherd's crook: a staff with a hook, the tall silhouette of this tile
    base = L.spot("crook", 125, 0.63, 0.06)
    d = pol(1, 125 + 95)
    hr, top = 0.07, 0.52
    pts = [base, base + Vector((0, 0, (top - hr) * 0.5)), base + Vector((0, 0, top - hr))]
    for ang in (150, 120, 90, 60, 30, 0, -30, -55):
        cc = base + Vector((0, 0, top - hr)) + d * hr
        phi = math.radians(ang)
        pts.append(cc + d * hr * math.cos(phi) + Vector((0, 0, 1)) * hr * math.sin(phi))
    wood.tube(pts, 0.024, 0.018, n=5, s0=0.8, s1=1.0)
    # low fence at the front
    posts = [L.spot(f"post{i}", a, 0.70, 0.045) for i, a in enumerate((224, 240, 256))]
    for p in posts:
        wood.box(p, 0.05, 0.05, 0.17, rot=20, s0=0.75, s1=1.0, top_scale=0.8)
    for z in (0.06, 0.12):
        wood.tube([q + Vector((0, 0, z)) for q in posts], 0.014, n=4)
    tuft = Part("Fleece_Tufts", "Fleece_Tuft", jitter=0.06)
    for i, (dx, dy, hh) in enumerate(((0.0, 0.07, 0.15), (-0.065, -0.05, 0.12), (0.07, -0.05, 0.11))):
        p = L.at(f"tuft{i}", 0.64 + dx, dy, 0.05)
        tuft.frustum(p, hh, 0.055, 0.0, n=5, rot=20 * i, s0=0.65, s1=1.0)
    for p in (wool, wood, tuft):
        m.add(p)
    return finish(m, L, key)


# ----------------------------------------------------------------------------- grain
def crop_row(ridge: Part, ears: Part, x: float, y0: float, y1: float, along_y: bool = True) -> None:
    length = abs(y1 - y0)
    c = Vector((x, (y0 + y1) / 2, ZB)) if along_y else Vector(((y0 + y1) / 2, x, ZB))
    ridge.box(c, 0.085 if along_y else length, length if along_y else 0.085, 0.10, top_scale=0.6, s0=0.8, s1=1.0)
    n = max(3, int(length / 0.075))
    for k in range(n):
        t = (k + 0.5) / n
        u = lerp(y0, y1, t)
        p = Vector((x, u, ZB + 0.095)) if along_y else Vector((u, x, ZB + 0.095))
        ears.frustum(p, 0.08, 0.034, 0.0, n=4, rot=45 + 10 * (k % 2), s0=0.78, s1=1.0, caps=(False, False))


def stook(part: Part, band: Part, c: Vector, r: float, h: float, rot: float) -> None:
    part.frustum(c, h, r, r * 0.14, n=7, rot=rot, s0=0.72, s1=1.0, caps=(True, True))
    band.frustum(c + Vector((0, 0, h * 0.38)), h * 0.12, r * 0.74, r * 0.68, n=7, rot=rot, s0=0.8, s1=1.0, caps=(False, False))


def build_grain() -> Layout:
    key, L = "grain", Layout("grain")
    m = Model("Tile_grain")
    tile_body(m, key, "Grain_Ground", "Grain_Edge", lambda ring, a: 0.0, ring_shade=(1.0, 0.99, 0.96, 0.92))
    ridge = Part("Grain_Rows", "Grain_Row", jitter=0.04)
    ears = Part("Grain_Ears", "Grain_Ear", jitter=0.05)
    for x in (-0.52, -0.625, -0.73):
        crop_row(ridge, ears, x, -0.24, 0.20)
    for x in (0.52, 0.625, 0.73):
        crop_row(ridge, ears, x, -0.20, 0.24)
    crop_row(ridge, ears, -0.60, -0.21, 0.21, along_y=False)  # one low front row
    straw = Part("Grain_Stooks", "Grain_Straw", jitter=0.05)
    band = Part("Grain_Bands", "Grain_Edge", jitter=0.03)
    stook(straw, band, L.spot("stook_tall", 62, 0.62, 0.15), 0.15, 0.42, 5)
    stook(straw, band, L.spot("stook_b", 118, 0.62, 0.12), 0.12, 0.31, 30)
    for p in (ridge, ears, straw, band):
        m.add(p)
    return finish(m, L, key)


# ----------------------------------------------------------------------------- clay
def terrace_layer(part: Part, a0: float, a1: float, rin: float, rout_fn, z0: float, h: float, inset: float) -> None:
    """One slab of the crescent mesa: an arc-shaped polygon between two radii, extruded."""
    steps = max(4, int((a1 - a0) / 8))
    outer = [pol(rout_fn(a0 + (a1 - a0) * i / steps) - inset, a0 + (a1 - a0) * i / steps) for i in range(steps + 1)]
    inner = [pol(rin + inset, a1 - (a1 - a0) * i / steps) for i in range(steps + 1)]
    pts = [(p.x, p.y) for p in outer + inner]
    part.prism_poly(pts, z0, z0 + h, inset=0.04, s0=0.78, s1=1.0, c=Vector((0, 0, 0)))


def build_clay() -> Layout:
    key, L = "clay", Layout("clay")
    m = Model("Tile_clay")
    tile_body(m, key, "Clay_Ground", "Clay_Edge", lambda ring, a: 0.015 * math.sin(math.radians(a * 3)), ring_shade=(1.0, 0.97, 0.93, 0.9))
    A, B, C = "Clay_Strata_A", "Clay_Strata_B", "Clay_Strata_C"
    parts = {n: Part(n, n, jitter=0.04) for n in (A, B, C)}

    def rout(a: float) -> float:  # outer edge of the crescent: bulges at the two back bays, dips at the corner
        return 0.66 + 0.12 * math.sin(math.radians(3 * (a - 90))) ** 2

    z = ZB
    for i, (mat, h) in enumerate(((A, 0.12), (B, 0.08), (C, 0.10), (A, 0.08), (B, 0.06))):
        terrace_layer(parts[mat], 42 + 6 * i, 138 - 6 * i, 0.50 + 0.025 * i, rout, z, h, 0.03 * i)
        z += h
    L.at("mesa_left", 0.30, 0.55, 0.15)
    L.at("mesa_right", -0.30, 0.55, 0.15)
    strata(parts, L.spot("step_c", 0, 0.62, 0.14), 0.14, [(C, 0.09), (A, 0.08), (B, 0.05)], 12)
    strata(parts, L.spot("step_d", 180, 0.62, 0.14), 0.14, [(A, 0.11), (B, 0.08), (C, 0.06)], 40)
    strata(parts, L.spot("disc_f", 240, 0.62, 0.10), 0.10, [(B, 0.06), (C, 0.04)], 15)
    strata(parts, L.spot("disc_g", 300, 0.62, 0.095), 0.095, [(C, 0.05), (A, 0.04)], 30)
    for p in parts.values():
        m.add(p)
    return finish(m, L, key)


def strata(parts: dict[str, Part], c: Vector, r: float, layers: list[tuple[str, float]], rot: float) -> None:
    z = 0.0
    for i, (mat, h) in enumerate(layers):
        r0 = r * (1.0 - 0.06 * i)
        r1 = r0 * 0.95
        parts[mat].frustum(c + Vector((0, 0, z)), h, r0, r1, n=6, rot=rot + 7 * i, s0=0.78, s1=1.0, caps=(i == 0, True))
        z += h


# ----------------------------------------------------------------------------- stone
def crystal(body: Part, tip: Part, c: Vector, r: float, h: float, lean: float, toward: float, rot: float) -> None:
    xf = tilt(lean, toward)
    hb = h * 0.6
    body.frustum(c, hb, r, r * 0.92, n=6, rot=rot, s0=0.6, s1=0.9, caps=(False, False), xf=xf)
    tip.frustum(c + xf @ Vector((0, 0, hb)), h - hb, r * 0.92, 0.0, n=6, rot=rot, s0=0.9, s1=1.0, caps=(False, False), xf=xf)


def boulder(part: Part, c: Vector, r: float, h: float, seed: float) -> None:
    part.blob(c + Vector((0, 0, h * 0.4)), r, r * 0.88, h * 0.6, sub=1, seed=seed, jit=0.14, s0=0.68, s1=1.0, flat_bottom=0.6)


def build_stone() -> Layout:
    key, L = "stone", Layout("stone")
    m = Model("Tile_stone")
    tile_body(m, key, "Stone_Ground", "Stone_Edge", lambda ring, a: 0.022 * (hash01(a * 1.3, ring) - 0.5) * 2, ring_shade=(1.0, 0.96, 0.92, 0.88))
    body = Part("Stone_Crystals", "Stone_Crystal", jitter=0.07)
    tip = Part("Stone_Crystal_Tips", "Stone_Crystal_Light", jitter=0.06)
    rock = Part("Stone_Boulders", "Stone_Boulder", jitter=0.06)
    a = L.spot("cluster_tall", 60, 0.62, 0.17)
    crystal(body, tip, a, 0.085, 0.74, 4, 60, 0)
    crystal(body, tip, a + pol(0.115, 205, 0), 0.07, 0.50, 9, 120, 15)  # lean outward, never into the token area
    crystal(body, tip, a + pol(0.12, 330, 0), 0.06, 0.38, 11, 20, 30)
    crystal(body, tip, a + pol(0.10, 110, 0), 0.05, 0.27, 14, 90, 10)
    b = L.spot("cluster_b", 120, 0.62, 0.15)
    crystal(body, tip, b, 0.075, 0.54, 5, 120, 10)
    crystal(body, tip, b + pol(0.10, 335, 0), 0.06, 0.36, 10, 80, 0)
    crystal(body, tip, b + pol(0.09, 235, 0), 0.05, 0.25, 12, 170, 20)
    boulder(rock, L.spot("boulder_e", 0, 0.62, 0.15), 0.15, 0.20, 1)
    boulder(rock, L.spot("boulder_w", 180, 0.62, 0.14), 0.14, 0.17, 2)
    crystal(body, tip, L.spot("shard_f", 240, 0.62, 0.06), 0.055, 0.22, 8, 240, 0)
    crystal(body, tip, L.spot("shard_g", 300, 0.62, 0.06), 0.05, 0.18, 8, 300, 12)
    boulder(rock, L.spot("pebble", 270, 0.60, 0.07), 0.07, 0.08, 5)
    for p in (body, tip, rock):
        m.add(p)
    return finish(m, L, key)


# ----------------------------------------------------------------------------- barren
def build_barren() -> Layout:
    key, L = "barren", Layout("barren")
    m = Model("Tile_barren")
    tile_body(m, key, "Barren_Ground", "Barren_Edge", lambda ring, a: (0.02 if ring == 2 else 0.03) * math.sin(math.radians(a * 3 + 40)), ring_shade=(1.0, 0.98, 0.95, 0.92))
    dune = Part("Barren_Dunes", "Barren_Dune", jitter=0.03)
    for name, deg, rho, rx, ry, h in (
        ("dune_a", 15, 0.64, 0.28, 0.13, 0.18),
        ("dune_b", 200, 0.63, 0.29, 0.13, 0.16),
        ("dune_c", 300, 0.64, 0.2, 0.1, 0.11),
    ):
        p = L.spot(name, deg, rho, ry * 1.2)
        dune.mound(p + Vector((0, 0, -0.01)), rx, ry, h, n=14, rings=3, rot=deg + 90, s0=0.84, s1=1.0, seed=deg, wobble=0.04, bend=0.55)
    stone = Part("Barren_Monolith", "Barren_Monolith", jitter=0.05)
    cap = Part("Barren_Monolith_Cap", "Barren_Monolith_Light", jitter=0.04)
    # a standing stone and a companion at the back
    for name, deg, rho, sx, sy, h, lean in (
        ("monolith", 76, 0.62, 0.17, 0.12, 0.64, 3),
        ("companion_a", 136, 0.62, 0.12, 0.09, 0.34, -6),
    ):
        p = L.spot(name, deg, rho, max(sx, sy) * 0.8)
        xf = tilt(lean, deg + 90)
        stone.box(p, sx, sy, h * 0.78, rot=deg, s0=0.66, s1=0.95, top_scale=0.86, xf=xf)
        top_c = p + xf @ Vector((0, 0, h * 0.78))
        cap.box(top_c, sx * 0.86, sy * 0.86, h * 0.22, rot=deg, s0=0.92, s1=1.0, top_scale=0.7, xf=xf)
    peb = Part("Barren_Pebbles", "Barren_Monolith", jitter=0.06)
    boulder(peb, L.spot("pebble_a", 245, 0.62, 0.06), 0.06, 0.07, 3)
    boulder(peb, L.spot("pebble_b", 335, 0.50, 0.04), 0.04, 0.05, 7)
    for p in (dune, stone, cap, peb):
        m.add(p)
    return finish(m, L, key)


# ----------------------------------------------------------------------------- driver
def finish(m: Model, L: Layout, key: str):
    report = lib.validate_tile(m, key)
    report["problems"] += L.problems()
    return m, report


BUILDERS = {
    "timber": build_timber,
    "fleece": build_fleece,
    "grain": build_grain,
    "clay": build_clay,
    "stone": build_stone,
    "barren": build_barren,
}


def main() -> None:
    args = lib.cli()
    wanted = [k for k in (args.only.split(",") if args.only else BUILDERS) if k]
    reports = []
    for key in wanted:
        lib.reset_scene()
        model, report = BUILDERS[key]()
        reports.append(report)
        if not args.no_export:
            model.export(Path(args.out) / "terrain" / f"{key}.glb")
            lib.save_blend(Path(args.blend) / f"terrain-{key}.blend")
        if args.render:
            lib.render_tile_views(model, args.render, key, args.views, args.res)
    print("TERRAIN_REPORT " + json.dumps(reports))
    problems = [f"{r['model']}: {p}" for r in reports for p in r["problems"]]
    if problems:  # a tile that breaks the contract (footprint, token clearance, triangle budget) fails the build
        for line in ["TILE CONTRACT VIOLATIONS:", *problems]:
            print(line)
        raise SystemExit(2)


main()
