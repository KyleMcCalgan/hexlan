"""PILOT: fleece, grain, clay, stone and barren rebuilt from references/*.jpeg, in the style and on the slab of
timber_pilot.py. Awaiting approval: writes to build/pilot/ only.

    blender --background --factory-startup --python scripts/blender/terrain_pilot.py -- --only grain [--render]

The sheets put their big forms in the corners and over the clearing, where the game puts towns and the
number token. Here the same forms are wrapped round the back of the token, inside the README contract.
"""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import bmesh
from mathutils import Matrix, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import lib  # noqa: E402
import timber_pilot as base  # noqa: E402  (also registers the shared slab colours)
from lib import Model, Part, hash01, lerp, pol  # noqa: E402
from palette import MATERIALS  # noqa: E402

G = base.GROUND
UP = Vector((0, 0, 1))
MATERIALS.update(base.muted({
    "FleeceP_Ground": (0x84B818, 0.9, {}), "FleeceP_Hedge": (0x62B41C, 0.85, {}),
    "FleeceP_Wool": (0xFFF3E6, 0.95, {}), "FleeceP_Face": (0xF3B068, 0.8, {}), "FleeceP_Leg": (0x8F4F22, 0.8, {}),
    "FleeceP_Eye": (0x3A2012, 0.5, {}), "FleeceP_Wall": (0xA3A3AC, 0.9, {}),
    "GrainP_Ground": (0xFAD15E, 0.9, {}), "GrainP_Sheaf": (0xFAC01A, 0.8, {}),
    "GrainP_Band": (0x8C451C, 0.8, {}), "GrainP_Hay": (0xF6BC2E, 0.85, {}), "GrainP_Hay_Ring": (0xC9851A, 0.85, {}),
    "ClayP_Ground": (0xCB5528, 0.9, {}), "ClayP_Rock": (0xDD6230, 0.85, {}), "ClayP_Cream": (0xFBCF94, 0.85, {}),
    "ClayP_Pot": (0xCC632E, 0.75, {}), "ClayP_Kiln": (0xFBDFB0, 0.8, {}), "ClayP_Dark": (0x5E2712, 0.9, {}),
    "StoneP_Ground": (0x555962, 0.9, {}), "StoneP_Rock": (0x9A9BA3, 0.8, {}), "StoneP_Wood": (0xBE6C28, 0.8, {}),
    "StoneP_Dark": (0x3A281C, 0.9, {}), "StoneP_Crystal": (0x46B6FA, 0.4, {}),
    "BarrenP_Ground": (0xFACA72, 0.9, {}), "BarrenP_Pad": (0xFFD79C, 0.9, {}), 
}))


# ----------------------------------------------------------------------------- helpers
class Kit:
    """Parts by material, created on first use, so a builder just says which colour it wants."""

    def __init__(self, key: str, pad_mat: str = "Tile_Pad"):
        self.key, self.m, self.parts = key, Model(f"Tile_{key}"), {}
        base.slab(self.m, (0, 0), 0.405, key.title(), f"{key.title()}P_Ground", pad_mat)

    def __call__(self, mat: str, smooth: bool = True, jitter: float = 0.0) -> Part:
        if mat not in self.parts:
            name = f"{self.key.title()}P_{mat}"
            label = "Ripples_Ground" if mat == "Ground" else mat
            self.parts[mat] = Part(f"{self.key.title()}_{label}", name, smooth=smooth, jitter=jitter, recalc=False)
        return self.parts[mat]

    def done(self) -> Model:
        for p in self.parts.values():
            self.m.add(p)
        return self.m


def at(rho: float, deg: float, z: float = G) -> Vector:
    return pol(rho, deg, z)


def rout(deg: float) -> float:
    """Furthest radius a prop may reach at this angle: off the road bed and off a town at the corner."""
    d = abs(((deg - 30) % 60 + 30) % 60 - 30)  # degrees away from the nearest corner (30, 90, 150 ...)
    r = 0.768 / math.cos(math.radians(30 - d))
    s = math.sin(math.radians(d))
    if s < 0.278:
        r = min(r, math.cos(math.radians(d)) - math.sqrt(0.278**2 - s * s))
    return r


def lathe(part: Part, c, prof, n, lobes=0, amp=0.0, xf=None, close=True, rot=0.0):
    """Revolve (radius, z, shade[, lobe strength]) bottom to top; lobes make scalloped straw and flares."""
    rings = []
    for r, z, s, *k in prof:
        ring = []
        for i in range(n):
            a = 2 * math.pi * i / n + math.radians(rot)
            w = -math.cos(lobes * a) * (k[0] if k else 1.0) if lobes else 0.0
            p = Vector((math.cos(a) * r * (1 + amp * w), math.sin(a) * r * (1 + amp * w), z))
            ring.append(part.v(c + (xf @ p if xf else p), s * (1 + 0.10 * (w - 1) if lobes else 1)))
        rings.append(ring)
    part.loft(rings)
    if close:
        part.cap(rings[-1])
    return rings


def ellipsoid(part: Part, c, rx, ry, rz, n, m, xf=None, puff=0.0, s0=0.78, s1=1.0):
    def put(p, s):
        return part.v(c + (xf @ p if xf else p), s)
    rings = []
    for j in range(1, m):
        t = math.pi * j / m - math.pi / 2
        ring = []
        for i in range(n):
            a = 2 * math.pi * (i + 0.5 * (j % 2)) / n
            k = 1 + puff * (1 if (i + j) % 2 else -1) * math.cos(t)
            ring.append(put(Vector((math.cos(a) * math.cos(t) * rx, math.sin(a) * math.cos(t) * ry, math.sin(t) * rz)) * k,
                            lerp(s0, s1, (math.sin(t) + 1) / 2) * (1 - 0.6 * puff * (k < 1))))
        rings.append(ring)
    part.loft(rings)
    lo, hi = put(Vector((0, 0, -rz)), s0), put(Vector((0, 0, rz)), s1)
    for i in range(n):
        part.f([rings[0][(i + 1) % n], rings[0][i], lo])
        part.f([rings[-1][i], rings[-1][(i + 1) % n], hi])


def block(part: Part, c, sx, sy, sz, xf=None, bevel=0.012, taper=1.0, s0=0.78):
    """A soft-edged block standing on c: chamfered upright edges and a chamfered top."""
    def ring(kx, ky, z, s):
        hx, hy, b = sx / 2 * kx, sy / 2 * ky, bevel * min(kx, ky)
        pts = ((hx, -hy + b), (hx, hy - b), (hx - b, hy), (-hx + b, hy), (-hx, hy - b), (-hx, -hy + b), (-hx + b, -hy), (hx - b, -hy))
        return [part.v(c + (xf @ Vector((x, y, z)) if xf else Vector((x, y, z))), s) for x, y in pts]
    k = lerp(1.0, taper, 1 - bevel / sz)
    rings = [ring(1, 1, 0, s0), ring(k, k, sz - bevel, 0.96), ring(taper - 2 * bevel / sx, taper - 2 * bevel / sy, sz, 1.0)]
    part.loft(rings)
    part.cap(rings[-1])


def rz(deg: float) -> Matrix:
    return Matrix.Rotation(math.radians(deg), 3, "Z")


def ry(deg: float) -> Matrix:
    return Matrix.Rotation(math.radians(deg), 3, "Y")


# ----------------------------------------------------------------------------- fleece
def fluff(part: Part, c, rx, ry, rz, xf, amp=0.46, floor=-0.55) -> None:
    """A fleece of twelve big soft puffs: a sphere swelling round the corners of an icosahedron, darker in the
    creases between them. Faces below `floor` (never seen) are left out."""
    probe = bmesh.new()  # the corners of the same icosphere, so every puff is centred on a vertex
    seeds = [v.co.normalized() for v in bmesh.ops.create_icosphere(probe, subdivisions=1, radius=1.0)["verts"]]
    tilt_ = Matrix.Rotation(0.30, 3, "X") @ Matrix.Rotation(0.2, 3, "Y")
    verts = bmesh.ops.create_icosphere(part.bm, subdivisions=3, radius=1.0)["verts"]
    low = set()
    for v in verts:
        d = v.co.normalized()
        near = min(1.0, math.degrees(max(seeds, key=lambda q: q.dot(d)).angle(d)) / 37.4)
        d = tilt_ @ d
        puff = math.sqrt(1 - 0.92 * near * near)  # 1 on top of a puff, falling steeply into the crease
        k = 1.05 - amp * (1 - puff)
        if d.z < floor:
            low.add(v)
        v.co = c + xf @ Vector((d.x * rx * k, d.y * ry * k, d.z * rz * k))
        v[part.sh] = (0.46 + 0.54 * min(1.0, puff * 1.12)) * lerp(0.80, 1.0, min(1.0, (d.z + 1) / 1.3))
    probe.free()
    bmesh.ops.delete(part.bm, geom=[f for f in {f for v in low for f in v.link_faces} if all(v in low for v in f.verts)], context="FACES")


def sheep(k: Kit, c: Vector, heading: float, look: float) -> None:
    """Round fleece, big head turned by `look` degrees, woolly fringe, paddle ears and stubby feet."""
    body = rz(heading)
    p = lambda x, y, z: c + body @ Vector((x, y, z))  # noqa: E731
    for x, y in ((0.070, 0.062), (0.070, -0.062), (-0.078, 0.062), (-0.078, -0.062)):
        lathe(k("Leg"), p(x, y, 0), [(0.031, 0, 0.9), (0.027, 0.095, 0.85)], 6, close=False)
    fluff(k("Wool"), p(-0.018, 0, 0.152), 0.160, 0.143, 0.130, body)
    # tail
    ellipsoid(k("Wool"), p(-0.166, 0, 0.165), 0.030, 0.028, 0.030, 6, 3, body, s0=0.86)
    turn = body @ rz(look)
    neck = p(0.088, 0, 0.186)
    h = lambda x, y, z: neck + turn @ Vector((x, y, z))  # noqa: E731
    ellipsoid(k("Face"), h(0.052, 0, 0.0), 0.076, 0.073, 0.073, 10, 6, turn @ ry(12), s0=0.82)
    # fringe: a scalloped woolly cap pulled down over the brow
    cap = turn @ ry(-24)
    rings = lathe(k("Wool"), h(0.026, 0, 0.032), [(0.066, -0.008, 0.80), (0.078, 0.014, 0.96), (0.066, 0.044, 1.0), (0.034, 0.063, 1.0)], 12, 6, 0.09, xf=cap, close=False)
    tip = k("Wool").v(h(0.026, 0, 0.032) + cap @ Vector((0, 0, 0.069)), 1.0)
    for i in range(12):
        k("Wool").f([rings[-1][i], rings[-1][(i + 1) % 12], tip])
    for s in (-1, 1):
        ellipsoid(k("Face"), h(0.036, s * 0.096, 0.010), 0.018, 0.041, 0.023, 6, 4, turn @ rz(s * -18) @ Matrix.Rotation(s * -0.45, 3, "X"), s0=0.84)
        out = turn @ rz(s * 29) @ ry(-13)  # the way this eye looks
        eye = h(0.052, 0, 0.0) + out @ Vector((0.0725, 0, 0.0))
        k("Eye").f([k("Eye").v(eye + out @ Vector((0.0022, 0.0135 * math.cos(t), 0.0190 * math.sin(t))), 1.0) for t in (math.pi * j / 5 for j in range(10))])
        glint = eye + out @ Vector((0.0030, 0.003, 0.007))
        k("Wool").f([k("Wool").v(glint + out @ Vector((0, y, z)), 1.0) for y, z in ((-0.0040, -0.0040), (0.0040, -0.0040), (0.0040, 0.0040), (-0.0040, 0.0040))])


def hedge(k: Kit, a0: float, a1: float, h: float) -> None:
    """A clipped hedge block, broad and soft-edged, curving round the back of the clearing."""
    foot = sector(a0, a1, 0.470, 0.004)
    mid = sum(foot, Vector()) / len(foot)
    part, rings = k("Hedge"), []
    for f, z, s in ((1.0, 0.0, 0.64), (0.96, 0.68, 0.90), (0.86, 0.92, 1.0), (0.70, 1.0, 1.0)):
        rings.append([part.v(mid + (q - mid) * f + UP * (G + h * z), s) for q in foot])
    part.loft(rings)
    part.cap(rings[-1])


def build_fleece() -> Model:
    k = Kit("fleece")
    hedge(k, 66, 114, 0.27)
    hedge(k, 117, 160, 0.20)
    hedge(k, 20, 63, 0.20)
    sheep(k, at(0.618, 239), -30, -12)
    sheep(k, at(0.618, 353), 256, -14)
    # dry-stone wall: two courses following the edge of the clearing
    for row, (n, a0, a1) in enumerate(((4, 280, 323), (3, 283, 320))):
        for i in range(n):
            a = lerp(a0, a1, (i + 0.5) / n)
            length = math.radians(a1 - a0) / n * 0.63 * 0.97
            tone = 0.86 + 0.14 * hash01(i, row, 4)
            block(k("Wall", False, 0.05), at(0.625, a, G + row * 0.074), length, 0.104 - 0.010 * row, 0.076, rz(a + 90), 0.012, 0.96, s0=0.74 * tone)
    return k.done()


# ----------------------------------------------------------------------------- grain
def sheaf(k: Kit, c: Vector, r: float, h: float, rot: float) -> None:
    lathe(k("Sheaf"), c, [(r * 0.95, 0, 0.72), (r, h * 0.10, 0.88), (r * 0.80, h * 0.34, 1.0), (r * 0.60, h * 0.56, 0.95)], 18, 6, 0.07, close=False, rot=rot)
    lathe(k("Band"), c, [(r * 0.62, h * 0.50, 0.85), (r * 0.70, h * 0.55, 1.0), (r * 0.62, h * 0.61, 0.95)], 12, close=False)
    top = lathe(k("Sheaf"), c, [(r * 0.56, h * 0.58, 0.72, 0.5), (r * 0.90, h * 0.76, 0.96), (r * 0.84, h * 0.93, 1.0), (r * 0.42, h * 1.0, 1.0, 0.6)], 18, 6, 0.10, close=False, rot=rot)[-1]
    mid = k("Sheaf").v(c + UP * h * 0.90, 0.86)
    for i in range(18):
        k("Sheaf").f([top[i], top[(i + 1) % 18], mid])


def bale(k: Kit, c: Vector, r: float, length: float, axis_deg: float, n: int = 20) -> None:
    """A round bale lying on its side: rolled ends and two ties."""
    axis = pol(1.0, axis_deg)
    side = Vector((-axis.y, axis.x, 0))
    def loop(part, d, rad, low=1.0, high=1.0):
        turn = [2 * math.pi * i / n for i in range(n)]
        return [part.v(c + UP * r + axis * d + (side * math.cos(a) + UP * math.sin(a)) * rad, lerp(low, high, (math.sin(a) + 1) / 2)) for a in turn]
    h, b = length / 2, r * 0.17
    hay, ring = k("Hay"), k("Hay_Ring")
    hay.loft([loop(hay, d, q, 0.70, 1.0) for d, q in ((-h, r - b), (-h + b * 0.4, r - b * 0.3), (-h + b, r), (h - b, r), (h - b * 0.4, r - b * 0.3), (h, r - b))])
    for d in (-h * 0.42, h * 0.42):
        ring.loft([loop(ring, d + o, q, 0.80, 1.0) for o, q in ((-0.007, r - 0.002), (-0.005, r + 0.003), (0.005, r + 0.003), (0.007, r - 0.002))])
    for sgn in (-1, 1):
        for q0, q1, part in ((1.0, 0.74, hay), (0.74, 0.62, ring), (0.62, 0.36, hay), (0.36, 0.22, ring)):
            pair = [loop(part, sgn * h, (r - b) * q0), loop(part, sgn * h, (r - b) * q1)]
            part.loft(pair if sgn > 0 else pair[::-1])
        hay.cap(loop(hay, sgn * h, (r - b) * 0.22), sgn > 0)


def build_grain() -> Model:
    k = Kit("grain")
    # bale and bundles stay between the number (0.45) and the road bed
    for rho, deg, r, h in ((0.622, 135, 0.146, 0.36), (0.612, 214, 0.122, 0.25), (0.612, 314, 0.124, 0.255)):
        sheaf(k, at(rho, deg), r, h, deg)
    bale(k, at(0.613, 56), 0.146, 0.235, -34)
    return k.done()


# ----------------------------------------------------------------------------- clay
def sector(a0: float, a1: float, rin: float, inset: float) -> list[Vector]:
    """Rounded footprint between two angles, filling the band behind the token. Counter-clockwise."""
    ts = (-1.0, -0.94, -0.72, -0.36, 0.0, 0.36, 0.72, 0.94, 1.0)
    outer, inner = [], []
    for t in ts:
        a = lerp(a0, a1, (t + 1) / 2)
        o = min(rout(a), rout(a - 5), rout(a + 5)) - inset
        mid, half = (o + rin) / 2, (o - rin) / 2 * max(0.0, 1 - abs(t) ** 6) ** 0.5
        outer.append(pol(mid + half, a))
        if abs(t) < 1:
            inner.append(pol(mid - half, a))
    return outer + inner[::-1]


def mesa(k: Kit, a0, a1, rin, layers, lean=0.10, inset=0.0) -> None:
    """Stacked strata. `layers` is (top height, material); the walls lean in and the crest is rounded."""
    foot = sector(a0, a1, rin, inset)
    mid = sum(foot, Vector()) / len(foot)
    H = layers[-1][0]
    def ring(part, z, extra=0.0, s=1.0):
        f = 1 - lean * z / H - extra
        return [part.v(mid + (p - mid) * f + UP * (G + z), s) for p in foot]
    z0 = 0.0
    for i, (z1, mat) in enumerate(layers):
        part = k(mat)
        last = i == len(layers) - 1
        rings = [ring(part, z0, 0, 0.80 if mat == "Rock" else 0.94), ring(part, z1 - (0.022 if last else 0), 0, 0.90 if mat == "Rock" else 1.0)]
        part.loft(rings)
        if last:
            crest = [ring(part, z1 - 0.022, 0, 0.92), ring(part, z1 - 0.005, 0.05, 1.0), ring(part, z1, 0.13, 1.0)]
            part.loft(crest)
            part.cap(crest[-1])
        z0 = z1


def pot(k: Kit, c: Vector, r: float) -> None:
    lathe(k("Pot"), c, [(r * 0.62, 0, 0.7), (r * 0.94, r * 0.36, 0.84), (r, r * 0.72, 0.95), (r * 0.86, r * 1.14, 1.0), (r * 0.62, r * 1.34, 0.86),
                        (r * 0.74, r * 1.42, 0.98), (r * 0.74, r * 1.56, 1.0), (r * 0.54, r * 1.58, 1.0), (r * 0.50, r * 1.36, 0.6)], 16, close=False)
    k("Dark").cap(k("Dark").ring(c, r * 1.38, r * 0.51, r * 0.51, 16, 0, 1.0))


def build_clay() -> Model:
    k = Kit("clay")
    R, C = "Rock", "Cream"
    mesa(k, 57, 123, 0.462, [(0.08, R), (0.15, C), (0.24, R), (0.315, C), (0.46, R)], 0.13)
    for lo, hi in (((126, 186), (124, 160)), ((-6, 54), (20, 56))):
        mesa(k, *lo, 0.462, [(0.05, R), (0.105, C), (0.19, R)], 0.10)
        mesa(k, *hi, 0.505, [(0.185, R), (0.245, C), (0.335, R)], 0.12, 0.03)
    pot(k, at(0.605, 203), 0.128)
    pot(k, at(0.600, 235), 0.098)
    # kiln: plinth, dome, chimney and a dark mouth turned to the viewer
    c = at(0.612, 311)
    lathe(k("Pot"), c, [(0.156, 0, 0.75), (0.156, 0.022, 0.95), (0.146, 0.032, 1.0)], 18)
    lathe(k("Kiln"), c, [(0.134, 0.030, 0.84), (0.134, 0.085, 0.95), (0.114, 0.145, 1.0), (0.072, 0.190, 1.0), (0.045, 0.203, 0.86),
                         (0.052, 0.212, 0.98), (0.052, 0.236, 1.0), (0.034, 0.240, 1.0), (0.032, 0.215, 0.6)], 18, close=False)
    k("Dark").cap(k("Dark").ring(c, 0.222, 0.033, 0.033, 12, 0, 1.0))
    # the mouth is wrapped on to the dome, following its profile, so that it neither floats nor sinks in
    dark, n, w = k("Dark"), 8, 0.058
    rows: list = [[], [], []]
    for i in range(n + 1):
        x = -w * math.cos(math.pi * i / n)
        z = 0.080 + 0.052 * math.sin(math.pi * i / n)
        for row, zz in zip(rows, (0.033, min(z, 0.086), z)):
            rad = 0.1385 if zz <= 0.086 else lerp(0.1385, 0.1185, (zz - 0.086) / 0.059)
            row.append(dark.v(c + Vector((x, -math.sqrt(rad**2 - x * x), zz)), 1.0))
    dark.loft(rows, closed=False)
    return k.done()


# ----------------------------------------------------------------------------- stone
def crag(part: Part, deg: float, pts, s_low=0.66) -> None:
    """A faceted rock: the convex hull of points given as (along the edge, outwards, height), turned to `deg`."""
    xf = rz(deg - 90)
    top = max(p[2] for p in pts)
    vs = [part.v(xf @ Vector((x, y, G + z)), lerp(s_low, 1.0, (z / top) ** 0.8)) for x, y, z in pts]
    mid = sum((v.co for v in vs), Vector()) / len(vs)
    res = bmesh.ops.convex_hull(part.bm, input=vs)
    for f in {g for g in res["geom"] if isinstance(g, bmesh.types.BMFace)}:
        f.normal_update()
        if f.normal.dot(f.calc_center_median() - mid) < 0:
            f.normal_flip()
    junk = [v for v in vs if v.is_valid and not v.link_faces]
    bmesh.ops.delete(part.bm, geom=junk, context="VERTS")


def crystal(part: Part, c: Vector, r: float, h: float, lean: float, toward: float) -> None:
    d = pol(1, toward)
    xf = Matrix.Rotation(math.radians(lean), 3, Vector((-d.y, d.x, 0)))
    part.frustum(c, h * 0.68, r * 0.82, r, n=6, rot=10, s0=0.72, s1=0.95, caps=(False, False), xf=xf)
    part.frustum(c + xf @ Vector((0, 0, h * 0.68)), h * 0.32, r, 0, n=6, rot=10, s0=0.95, s1=1.0, caps=(False, False), xf=xf)


def build_stone() -> Model:
    k = Kit("stone")
    rock = k("Rock", False, 0.07)
    # main peak, set back a little so the mine mouth stands clear of the token
    crag(rock, 90, [(-0.36, 0.515, 0), (0.36, 0.515, 0), (-0.27, 0.650, 0), (0.27, 0.650, 0), (-0.09, 0.722, 0), (0.09, 0.722, 0),
                    (-0.27, 0.530, 0.19), (0.28, 0.530, 0.17), (-0.17, 0.535, 0.35), (0.19, 0.540, 0.33), (-0.03, 0.525, 0.43), (0.08, 0.530, 0.42),
                    (-0.20, 0.650, 0.29), (0.20, 0.650, 0.30), (-0.03, 0.600, 0.57), (0.05, 0.640, 0.54), (0.0, 0.705, 0.38)])
    # shoulders, then the boulders beside the token, then two loose rocks: all overlap into one mass
    crag(rock, 130, [(-0.20, 0.50, 0), (0.22, 0.50, 0), (0.17, 0.72, 0), (-0.10, 0.71, 0), (-0.21, 0.63, 0), (-0.14, 0.52, 0.17), (0.14, 0.525, 0.26),
                     (-0.02, 0.535, 0.29), (0.05, 0.62, 0.34), (-0.10, 0.63, 0.24), (0.12, 0.69, 0.22)])
    crag(rock, 50, [(-0.22, 0.50, 0), (0.20, 0.50, 0), (0.21, 0.63, 0), (0.10, 0.71, 0), (-0.17, 0.72, 0), (-0.13, 0.525, 0.24), (0.13, 0.52, 0.19),
                    (0.01, 0.535, 0.26), (-0.05, 0.63, 0.31), (0.11, 0.63, 0.22), (-0.12, 0.69, 0.20)])
    crag(rock, 172, [(-0.24, 0.500, 0), (0.20, 0.472, 0), (0.25, 0.58, 0), (0.12, 0.745, 0), (-0.13, 0.725, 0), (-0.25, 0.63, 0), (-0.17, 0.515, 0.13), (0.15, 0.500, 0.16),
                     (-0.06, 0.505, 0.21), (0.08, 0.540, 0.27), (-0.04, 0.600, 0.28), (0.10, 0.670, 0.21), (-0.14, 0.660, 0.17)])
    crag(rock, 8, [(-0.20, 0.472, 0), (0.24, 0.500, 0), (0.25, 0.63, 0), (0.13, 0.725, 0), (-0.12, 0.745, 0), (-0.25, 0.58, 0), (-0.14, 0.500, 0.18), (0.17, 0.515, 0.14),
                   (0.05, 0.505, 0.23), (-0.06, 0.540, 0.28), (0.05, 0.610, 0.30), (-0.10, 0.670, 0.20), (0.14, 0.660, 0.16)])
    crag(rock, 205, [(-0.10, 0.51, 0), (0.09, 0.49, 0), (0.11, 0.60, 0), (0.01, 0.68, 0), (-0.10, 0.62, 0), (-0.05, 0.535, 0.12), (0.05, 0.53, 0.14), (0.02, 0.61, 0.15), (-0.05, 0.60, 0.11)])
    crag(rock, 336, [(-0.08, 0.51, 0), (0.07, 0.51, 0), (0.08, 0.61, 0), (0.0, 0.66, 0), (-0.09, 0.61, 0), (0.03, 0.54, 0.09), (-0.04, 0.55, 0.12), (0.0, 0.60, 0.11)])
    # mine mouth: leaning posts, a lintel and the dark behind them
    wood = k("Wood", False)
    dark = k("Dark", False)
    dark.f([dark.v(Vector((x, y, G + z)), s) for x, y, z, s in ((-0.085, 0.492, 0, 1), (0.085, 0.492, 0, 1), (0.070, 0.492, 0.17, 0.8), (-0.070, 0.492, 0.17, 0.8))])
    for s in (-1, 1):
        block(wood, Vector((s * 0.098, 0.486, G)), 0.046, 0.054, 0.180, ry(-s * 7), 0.008, 1.0, s0=0.8)
    block(wood, Vector((0, 0.488, G + 0.172)), 0.265, 0.066, 0.052, None, 0.011, 1.0, s0=0.88)
    c = at(0.605, 306)
    for dx, dy, r, h, lean, toward in ((0.0, 0.015, 0.044, 0.215, 3, 90), (0.078, 0.0, 0.032, 0.140, 16, 0), (-0.074, -0.004, 0.032, 0.125, 16, 180), (0.022, -0.058, 0.024, 0.085, 14, 280)):
        crystal(k("Crystal", False, 0.05), c + Vector((dx, dy, 0)), r, h, lean, toward)
    return k.done()


# ----------------------------------------------------------------------------- barren
def build_barren() -> Model:
    k = Kit("barren", "BarrenP_Pad")
    # wind ripples: low ridges with a shaded lee side, broken where the clearing and the rim are
    sand = k("Ground", True)
    for j in range(7):
        y0 = -0.70 + 0.235 * j
        run: list = []
        def flush():
            if len(run) > 2:
                sec = []
                for i, (x, y) in enumerate(run):
                    e = min(1.0, min(i, len(run) - 1 - i) / 4)
                    e = e * e * (3 - 2 * e)
                    sec.append([sand.v(Vector((x, y - 0.040 * e - 0.002, G + 0.0004)), 0.97), sand.v(Vector((x, y - 0.012 * e, G + 0.0004 + 0.018 * e)), 0.74),
                                sand.v(Vector((x, y, G + 0.0004 + 0.019 * e)), 1.0), sand.v(Vector((x, y + 0.130 * e + 0.002, G + 0.0004)), 1.0)])
                sand.loft(sec[::-1], closed=False)
            run.clear()
        for i in range(31):
            x = -0.78 + 1.56 * i / 30
            y = y0 + 0.040 * math.sin(x * 5.2 + j * 1.7) + 0.018 * math.sin(x * 11 + j)
            ok = all(math.hypot(x, y + o) > 0.415 and lib.hex_inside(Vector((x, y + o, 0)), 0.785) for o in (-0.045, 0, 0.10))
            if ok:
                run.append((x, y))
            else:
                flush()
        flush()
    return k.done()


BUILDERS = {"fleece": build_fleece, "grain": build_grain, "clay": build_clay, "stone": build_stone, "barren": build_barren}


def main() -> None:
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    names = argv[argv.index("--only") + 1].split(",") if "--only" in argv else list(BUILDERS)
    out, bad = lib.BUILD / "pilot", False
    for name in names:
        lib.reset_scene()
        m = BUILDERS[name]()
        report = lib.validate_tile(m, name)
        worst = max(max(v.x * math.cos(a) + v.y * math.sin(a) for a in (math.radians(60 * j) for j in range(6)))
                    for ob, v in m.vertices() if not ob.name.startswith("Tile_") and not ob.name.endswith("_Ground"))
        report["props_to_road_bed"] = round(math.sqrt(3) / 2 - 0.09375 - worst, 3)
        report["per_part"] = {ob.name: len(ob.data.loop_triangles) for ob in m.objects}
        del report["objects"]
        print("PILOT_REPORT " + json.dumps(report))
        m.export(out / "raw" / "contract" / "terrain" / f"{name}.glb")
        lib.save_blend(out / "blend" / f"{name}.blend")
        if "--render" in argv:
            base.render_views(out / "renders", name)
        bad |= bool(report["problems"]) or report["props_to_road_bed"] < 0
    if bad:
        raise SystemExit(2)


main()
