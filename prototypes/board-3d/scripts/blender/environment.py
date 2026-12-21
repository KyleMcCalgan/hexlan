"""The floating island and a few sea rocks.

    blender --background --factory-startup --python scripts/blender/environment.py [-- --render build/renders]

island.glb  Built around the outline of the standard 19-hex board (the grass starts at the tile edge), then a
            sand beach, then a rock skirt of stacked strata with ledges that reaches below the water.
            Origin at the board centre, y = 0 is the underside of the tiles, the sea sits at SEA_LEVEL.
rock_a/b/c.glb  sea stack and boulders, origin at the waterline, placed by the renderer.

Names are the contract with src/board/IslandEnvironment.ts.
"""
from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import lib  # noqa: E402
from lib import Model, Part, hash01, hex_inside, lerp, pol  # noqa: E402

SEA_LEVEL = -0.95
GRASS_Z = 0.40
SEG = 120  # angular segments (3 degrees)
ANG = [360.0 * i / SEG for i in range(SEG)]
SQ3 = math.sqrt(3)


# ----------------------------------------------------------------------------- the board outline
def board_centres() -> list[Vector]:
    """Hex centres of the standard 19-tile board, in the Blender frame (x, -z of the viewer)."""
    out = []
    for r in range(-2, 3):
        for q in range(-2, 3):
            if abs(q + r) <= 2:
                out.append(Vector((SQ3 * (q + r / 2), -1.5 * r, 0)))
    return out


def board_extent(theta: float, centres: list[Vector]) -> float:
    d = pol(1.0, theta)
    t = 5.6
    while t > 0:
        p = d * t
        if any((p - c).length < 1.2 and hex_inside(p - c, SQ3 / 2) for c in centres):
            return t
        t -= 0.02
    return 0.0


def periodic(values: list[float], fn, window: int) -> list[float]:
    n = len(values)
    return [fn([values[(i + k) % n] for k in range(-window, window + 1)]) for i in range(n)]


def noise(theta: float, seed: float) -> float:
    """Smooth periodic noise in about [-1, 1], different per seed."""
    a = math.radians(theta)
    p1, p2, p3 = hash01(seed, 1) * 6.28, hash01(seed, 2) * 6.28, hash01(seed, 3) * 6.28
    p4, p5 = hash01(seed, 4) * 6.28, hash01(seed, 5) * 6.28
    return (
        0.5 * math.sin(3 * a + p1) + 0.28 * math.sin(7 * a + p2) + 0.14 * math.sin(13 * a + p3)
        + 0.1 * math.sin(23 * a + p4) + 0.07 * math.sin(37 * a + p5)
    )


class Outline:
    def __init__(self) -> None:
        centres = board_centres()
        self.e = [max(0.0, board_extent(a, centres) - 0.03) for a in ANG]
        mx = periodic(self.e, max, 3)
        smooth = periodic(mx, lambda v: sum(v) / len(v), 5)
        self.s = [max(a, b) + 0.1 * noise(t, 11) for a, b, t in zip(smooth, self.e, ANG)]

    def radius(self, i: int, t: float, off: float, seed: float = 0.0, amp: float = 0.0) -> float:
        base = lerp(self.e[i], self.s[i], t) + off
        return base + (amp * noise(ANG[i], seed) if amp else 0.0)


# ----------------------------------------------------------------------------- island
# (name, material, z_top, z_bottom, off_top, off_bottom, wobble, seed): offsets are measured from the smoothed
# board outline. Each stratum leans in a little and the next one starts with a ledge, like cut layers of rock.
LAYERS = [
    ("Island_Lip", "Island_Grass", 0.22, 0.10, 0.52, 0.50, 0.10, 6),
    ("Island_Cliff_Earth", "Island_Earth", 0.10, -0.12, 0.46, 0.40, 0.14, 12),
    ("Island_Cliff_A", "Island_Rock_A", -0.12, -0.62, 0.62, 0.44, 0.26, 7),
    ("Island_Cliff_B", "Island_Rock_B", -0.62, -1.15, 0.58, 0.36, 0.28, 8),
    ("Island_Cliff_A", "Island_Rock_A", -1.15, -1.75, 0.5, 0.2, 0.28, 9),
    ("Island_Cliff_C", "Island_Rock_C", -1.75, -2.55, 0.28, -0.35, 0.26, 10),
    ("Island_Cliff_B", "Island_Rock_B", -2.55, -3.45, -0.2, -1.6, 0.2, 11),
]


def build_island() -> Model:
    m = Model("Island")
    o = Outline()
    parts: dict[str, Part] = {}

    def part(name: str, mat: str, jitter: float = 0.05) -> Part:
        if name not in parts:
            parts[name] = Part(name, mat, jitter=jitter, recalc=False)
        return parts[name]

    def sandiness(i: int) -> float:
        return max(0.0, min(1.0, 0.45 + 1.1 * noise(ANG[i], 31)))

    def ring(p: Part, t: float, off, z: float, shade: float, seed: float = 0.0, amp: float = 0.0, mott: float = 0.0, zamp: float = 0.0, jit: float = 0.0, floor=None):
        """A closed loop of vertices around the island. `floor` (radii of the ring above) keeps a ledge at least
        0.05 wide, so a layer can never fold back on the one above it (that would be culled and show a hole)."""
        pts, radii = [], []
        for i, a in enumerate(ANG):
            d = off(i) if callable(off) else off
            r = o.radius(i, t, d, seed, amp) + (jit * (hash01(i * 1.7, seed, z) - 0.5) if jit else 0.0)
            if floor is not None:
                r = max(r, floor[i] + 0.05)
            zz = z + (zamp * noise(a * 1.5, seed + 40) if zamp else 0.0) + (jit * 0.4 * (hash01(i * 2.3, seed, z + 1) - 0.5) if jit else 0.0)
            s = shade * (1.0 + (hash01(i * 0.7, z * 3.1, seed) - 0.5) * mott)
            pts.append(p.v(pol(r, a, zz), s))
            radii.append(r)
        ring.last_radii = radii
        return pts

    def strip(p: Part, a, b) -> None:
        n = len(a)
        for i in range(n):
            j = (i + 1) % n
            p.f([a[i], b[i], b[j], a[j]])

    # the core under the tiles (dark, hidden except in the hairline grooves)
    core = part("Island_Core", "Island_Earth", 0.02)
    c0 = core.v(Vector((0, 0, 0.08)), 0.5)
    ra = ring(core, 0.0, 0.0, 0.08, 0.5)
    for i in range(SEG):
        core.f([c0, ra[i], ra[(i + 1) % SEG]])
    rb = ring(core, 0.0, 0.0, GRASS_Z, 0.55)
    strip(core, rb, ra)

    shore = LAYERS[0][4]  # offset of the cliff top edge
    width = lambda i: 0.08 + 0.38 * sandiness(i)  # beach width varies: coves and rocky points
    grass = part("Island_Grass", "Island_Grass", 0.05)
    g0 = ring(grass, 0.0, 0.0, GRASS_Z, 0.8, mott=0.1)
    g1 = ring(grass, 0.35, 0.2, GRASS_Z, 1.0, seed=2, amp=0.06, mott=0.16)
    g2 = ring(grass, 1.0, lambda i: shore - width(i) - 0.04, GRASS_Z - 0.03, 0.94, seed=3, amp=0.1, mott=0.1)
    strip(grass, g0, g1)
    strip(grass, g1, g2)
    sand = part("Island_Sand", "Island_Sand", 0.04)
    s0 = ring(sand, 1.0, lambda i: shore - width(i) - 0.04, GRASS_Z - 0.03, 0.96, seed=3, amp=0.1)
    s1 = ring(sand, 1.0, lambda i: shore - width(i) * 0.4, 0.30, 1.0, seed=4, amp=0.1, mott=0.07)
    s2 = ring(sand, 1.0, shore, LAYERS[0][2], 0.94, seed=5, amp=0.1, mott=0.06)
    strip(sand, s0, s1)
    strip(sand, s1, s2)

    prev, prev_part, last = s2, sand, None
    floor = ring.last_radii
    for name, mat, zt, zb, ot, ob, wob, seed in LAYERS:
        p = part(name, mat, 0.08)
        top = ring(p, 1.0, ot, zt, 1.0, seed=seed, amp=wob, zamp=0.07, jit=0.14, floor=floor)
        strip(p, p.copy_ring(prev, prev_part), top)  # the ledge where the previous layer ends
        bot = ring(p, 1.0, ob, zb, 0.8, seed=seed + 0.5, amp=wob, zamp=0.07, jit=0.14)
        floor = ring.last_radii
        strip(p, top, bot)
        prev, prev_part, last = bot, p, (p, bot, zb)
    p, bot, zb = last
    tip = p.v(Vector((0, 0, zb - 0.5)), 0.45)
    for i in range(SEG):
        p.f([tip, bot[(i + 1) % SEG], bot[i]])

    # foam on the water at the foot of the cliffs (the renderer animates its opacity)
    def cliff_radius(i: int, z: float) -> float:
        for _, _, zt, zb, ot, ob, wob, seed in LAYERS:
            if zb <= z <= zt:
                k = (zt - z) / (zt - zb)
                a = o.radius(i, 1.0, ot, seed, wob)
                b = o.radius(i, 1.0, ob, seed + 0.5, wob)
                return lerp(a, b, k)
        return o.radius(i, 1.0, 0.0)

    foam = part("Island_Foam", "Island_Foam", 0.0)
    inner, outer = [], []
    for i, a in enumerate(ANG):
        w = cliff_radius(i, SEA_LEVEL)
        inner.append(foam.v(pol(w - 0.08, a, SEA_LEVEL + 0.03), 1.0))
        outer.append(foam.v(pol(w + 0.28 + 0.14 * noise(a * 2.0, 21), a, SEA_LEVEL + 0.03), 1.0))
    strip(foam, inner, outer)
    for p in parts.values():
        m.add(p)
    return m


# ----------------------------------------------------------------------------- sea rocks
def rock_stack() -> Model:
    """A sea stack of three tapering strata with a grass cap. Origin at the waterline."""
    m = Model("Rock_A")
    a = Part("Rock_A_Strata_A", "Island_Rock_A", jitter=0.07)
    b = Part("Rock_A_Strata_B", "Island_Rock_B", jitter=0.07)
    cap = Part("Rock_A_Cap", "Island_Grass", jitter=0.05)
    z = -0.6
    for i, (r, h, part) in enumerate(((0.85, 0.9, a), (0.74, 0.55, b), (0.6, 0.5, a))):
        part.frustum(Vector((0.0, 0.0, z)), h, r, r * 0.82, n=7, rot=15 * i, s0=0.6 + 0.1 * i, s1=1.0, sq=(1.0, 0.9))
        z += h
    cap.frustum(Vector((0.0, 0.0, z - 0.02)), 0.16, 0.5, 0.3, n=7, rot=10, s0=0.8, s1=1.0)
    for p in (a, b, cap):
        m.add(p)
    return m


def rock_pair() -> Model:
    m = Model("Rock_B")
    p = Part("Rock_B_Boulders", "Island_Rock_B", jitter=0.07)
    p.blob(Vector((0, 0, -0.1)), 0.55, 0.5, 0.65, sub=1, seed=4, jit=0.16, s0=0.6, s1=1.0)
    p.blob(Vector((0.62, 0.3, -0.25)), 0.3, 0.3, 0.4, sub=1, seed=8, jit=0.16, s0=0.6, s1=1.0)
    m.add(p)
    return m


def rock_small() -> Model:
    m = Model("Rock_C")
    p = Part("Rock_C_Boulders", "Island_Rock_C", jitter=0.07)
    p.blob(Vector((0, 0, -0.2)), 0.4, 0.36, 0.4, sub=1, seed=1, jit=0.16, s0=0.55, s1=1.0)
    p.blob(Vector((0.4, 0.2, -0.35)), 0.22, 0.2, 0.26, sub=1, seed=2, jit=0.16, s0=0.55, s1=1.0)
    m.add(p)
    return m


# ----------------------------------------------------------------------------- preview
def preview_board(res: str, out_dir: str) -> None:
    neighbour = lib.plain_material("Dbg_Tile", 0x88B48F)
    token = lib.plain_material("Dbg_Brass", 0xC9A24A, 0.4, 0.5)
    for k, c in enumerate(board_centres()):
        mat = neighbour if k % 2 == 0 else lib.plain_material("Dbg_Tile2", 0xD9B964)
        ob = lib._hex_prism(f"Dbg_Tile{k}", c, 0.985, lib.PLATEAU, mat)
        lib._hex_prism(f"Dbg_Tok{k}", c + Vector((0, 0, lib.PLATEAU)), 0.36, 0.08, token)
    # sea plane at the water level
    bpy.ops.mesh.primitive_plane_add(size=80, location=(0, 0, SEA_LEVEL))
    bpy.context.object.data.materials.append(lib.plain_material("Dbg_Sea", 0x6FB9C9, 0.3))
    lib.render_scene(out_dir, "island", "game,low,top,side", res, target=Vector((0, 0, 0.2)), dist=24.0)


def main() -> None:
    args = lib.cli()
    lib.reset_scene()
    island = build_island()
    report = {"island": {"triangles": island.triangles(), "objects": [o.name for o in island.objects]}}
    if not args.no_export:
        island.export(Path(args.out) / "environment" / "island.glb")
        lib.save_blend(Path(args.blend) / "island.blend")
    if args.render:
        preview_board(args.res, args.render)
    for key, fn in (("rock_a", rock_stack), ("rock_b", rock_pair), ("rock_c", rock_small)):
        lib.reset_scene()
        rock = fn()
        report[key] = {"triangles": rock.triangles(), "objects": [o.name for o in rock.objects]}
        if not args.no_export:
            rock.export(Path(args.out) / "environment" / f"{key}.glb")
    print("ENV_REPORT " + json.dumps(report))


main()
