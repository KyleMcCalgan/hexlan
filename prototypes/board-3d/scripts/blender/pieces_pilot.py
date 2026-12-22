"""PILOT: number tokens (gold and card), road, camp, town, robber and trading port rebuilt from references/*.jpeg.
Awaiting approval: writes to build/pilot/ only.

    blender --background --factory-startup --python scripts/blender/pieces_pilot.py

Keeps the renderer's contract (README): `Token_Rim` / `Token_Face` at unit radius, `Seat_Colour` recoloured per
player, camp door on +X, town door on the viewer's side, road one unit long along X. No finials: the owner asked
for plain roofs. The renderer draws camp and town at 1.4 times this size.
"""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import lib  # noqa: E402
from lib import Model, Part  # noqa: E402
from palette import MATERIALS  # noqa: E402

MATERIALS.update({
    "Token_Gold": (0xFFC41C, 0.45, {}), "Token_Card": (0xE6DCCB, 0.95, {}), "Token_Print": (0xFFFFFF, 0.7, {}),
    "PieceP_Wall": (0xFFDDAA, 0.8, {}), "PieceP_Door": (0x9A5520, 0.8, {}), "PieceP_Lawn": (0x86BC18, 0.85, {}),
    "Robber_Body": (0x4B4B57, 0.55, {}),
    "Port_Wood": (0xB9652B, 0.8, {}), "Port_Groove": (0x8A451A, 0.9, {}), "Port_Gold": (0xF6B52E, 0.5, {}),
    "Port_Iron": (0x4B4640, 0.6, {}), "Port_Glow": (0xFFE23A, 0.4, {"emissive": 0.9}),
})


class Soft(Part):
    """A part whose vertex normals follow its big faces, so narrow bevels shade as soft rounded edges."""

    def __init__(self, name: str, mat: str):
        super().__init__(name, mat, smooth=True, jitter=0.0, recalc=False)

    def finish(self, parent=None):
        ob = super().finish(parent)
        me = ob.data
        acc = [Vector() for _ in me.vertices]
        for f in me.polygons:
            for i in f.vertices:
                acc[i] += f.normal * f.area
        me.normals_split_custom_set_from_vertices([n.normalized() if n.length else Vector((0, 0, 1)) for n in acc])
        return ob


def rbox(part: Part, c, sx, sy, sz, r, b, xf=None, k=3, s0=0.8) -> None:
    """A box with rounded upright edges (radius r) and rounded top and bottom edges (b)."""
    def ring(inset, z, s):
        out = []
        rr = max(0.002, r - inset)
        for q, (ux, uy) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
            for i in range(k + 1):
                a = math.radians(90 * q + 90 * i / k)
                p = Vector((ux * (sx / 2 - inset - rr) + rr * math.cos(a), uy * (sy / 2 - inset - rr) + rr * math.sin(a), z))
                out.append(part.v(c + (xf @ p if xf else p), s))
        return out
    q = b * 0.3
    rings = [ring(b * 0.6, 0, s0), ring(0, b * 0.7, s0 + 0.08), ring(0, sz - b, 0.97), ring(q, sz - q, 1.0), ring(b, sz, 1.0)]
    part.loft(rings)
    part.cap(rings[-1])


def lathe(part: Part, prof, n: int, cap=True):
    rings = [part.ring(Vector(), z, r, r, n, 0, s) for r, z, s in prof]
    part.loft(rings)
    if cap:
        part.cap(rings[-1])


def inset_poly(pts, d):
    """Move every corner of a counter-clockwise outline inwards by about d."""
    out, n = [], len(pts)
    for i, p in enumerate(pts):
        a, b = Vector(pts[i - 1]), Vector(pts[(i + 1) % n])
        p = Vector(p)
        e0, e1 = (p - a).normalized(), (b - p).normalized()
        m = Vector((-e0.y, e0.x)) + Vector((-e1.y, e1.x))
        m.normalize()
        out.append(p + m * d / max(0.5, m.dot(Vector((-e1.y, e1.x)))))
    return out


# ----------------------------------------------------------------------------- number tokens
def token(style: str) -> Model:
    m = Model("Token")
    if style == "gold":
        face_r, face_z, n = 0.83, 0.195, 48
        rim = Soft("Token_Rim", "Token_Gold")
        lathe(rim, [(0.97, 0, 0.72), (1.0, 0.03, 0.80), (1.0, 0.17, 0.92), (0.975, 0.222, 1.0), (0.93, 0.24, 1.0), (0.885, 0.228, 0.98), (face_r + 0.012, face_z + 0.004, 0.80), (face_r - 0.01, face_z - 0.004, 0.86)], n, cap=False)
    else:  # two layers of die-cut card: a raw edge with a white printed face
        face_r, face_z, n = 0.985, 0.132, 48
        rim = Soft("Token_Rim", "Token_Card")
        lathe(rim, [(0.99, 0, 0.72), (1.0, 0.01, 0.80), (1.0, 0.118, 1.0), (face_r - 0.004, 0.1315, 1.0)], n, cap=False)
    m.add(rim)
    face = Part("Token_Face", "Token_Print", jitter=0.0, recalc=False, uv_radius=face_r)
    ring = face.ring(Vector(), face_z, face_r, face_r, n, 0, 1.0)
    mid = face.v(Vector((0, 0, face_z)), 1.0)
    for i in range(n):
        face.f([mid, ring[i], ring[(i + 1) % n]])
    m.add(face)
    return m


# ----------------------------------------------------------------------------- houses
def house(walls: Part, roof: Part, door: Part, c: Vector, w: float, d: float, eave: float, peak: float, t: float, over: float, turn: Matrix) -> None:
    """Gabled house on c, door towards local -y. `t` is the roof thickness, `over` its overhang."""
    def put(part, x, y, z, s):
        return part.v(c + turn @ Vector((x, y, z)), s)
    hw, hd = w / 2, d / 2
    outline = [(-hw, 0), (hw, 0), (hw, eave), (0, peak), (-hw, eave)]
    front, back = ([put(walls, x, y, z, 0.84 if z == 0 else 1.0) for x, z in outline] for y in (-hd, hd))
    walls.f(front)
    walls.f(back[::-1])
    for i, j in ((1, 2), (4, 0)):
        walls.f([front[i], back[i], back[j], front[j]])
    slope = (peak - eave) / hw
    ex = hw + over
    ze = eave - slope * over  # underside of the roof at the eaves
    v = t * math.sqrt(1 + slope * slope)  # roof thickness measured straight up
    prof = [(0, peak - 0.003), (-ex + 0.012, ze + 0.010 * slope), (-ex + 0.003, ze - 0.002), (-ex - 0.006, ze + 0.010), (-ex - 0.004, ze + v * 0.72), (-ex + 0.012, ze + v + 0.010 * slope),
            (-0.012, peak + v - 0.014 * slope), (0, peak + v - 0.007), (0.012, peak + v - 0.014 * slope),
            (ex - 0.012, ze + v + 0.010 * slope), (ex + 0.004, ze + v * 0.72), (ex + 0.006, ze + 0.010), (ex - 0.003, ze - 0.002), (ex - 0.012, ze + 0.010 * slope)]
    ccw = prof[::-1]  # seen from the front (-y), counter-clockwise
    b, y1 = 0.010, hd + over
    loops = []
    for y, inn in ((-y1, b), (-y1 + b * 0.35, b * 0.3), (-y1 + b, 0), (y1 - b, 0), (y1 - b * 0.35, b * 0.3), (y1, b)):
        pts = inset_poly(ccw, inn) if inn else [Vector(p) for p in ccw]
        loops.append([put(roof, p.x, y, p.y, 0.86 + 0.14 * min(1.0, max(0.0, (p.y - ze) / (peak + v - ze)))) for p in pts])
    roof.f(loops[0])
    for a, e in zip(loops, loops[1:]):
        for i in range(len(a)):
            j = (i + 1) % len(a)
            roof.f([a[j], a[i], e[i], e[j]])
    roof.f(loops[-1][::-1])
    dw, dh, k = w * 0.32, (eave + (peak - eave) * 0.42) * 0.72, 7
    arch = [(-dw / 2, 0), (dw / 2, 0)] + [(dw / 2 * math.cos(math.pi * i / k), dh - dw / 2 + dw / 2 * math.sin(math.pi * i / k)) for i in range(k + 1)]
    door.f([put(door, x, -hd - 0.0015, z, 1.0) for x, z in arch])


def camp() -> Model:
    m = Model("Piece_camp")
    turn = Matrix.Rotation(math.pi / 2, 3, "Z")  # door on +X
    wall, roof, door = Soft("Camp_Base", "PieceP_Wall"), Soft("Camp_Roof", "Seat_Colour"), Part("Camp_Door", "PieceP_Door", jitter=0.0, recalc=False)
    rbox(wall, Vector((0, 0, -0.004)), 0.228, 0.228, 0.040, 0.034, 0.014)
    body = Part("Camp_Walls", "PieceP_Wall", jitter=0.0, recalc=False)
    house(body, roof, door, Vector((0, 0, 0.034)), 0.184, 0.176, 0.080, 0.160, 0.034, 0.015, turn)
    for p in (wall, body, roof):
        m.add(p)
    m.add(door)
    return m


def town() -> Model:
    m = Model("Piece_town")
    lawn, roof, door = Soft("Town_Lawn", "PieceP_Lawn"), Soft("Town_Roofs", "Seat_Colour"), Part("Town_Doors", "PieceP_Door", jitter=0.0, recalc=False)
    rbox(lawn, Vector((0, 0, -0.004)), 0.300, 0.216, 0.034, 0.070, 0.012, k=3)
    body = Part("Town_Walls", "PieceP_Wall", jitter=0.0, recalc=False)
    still = Matrix.Identity(3)
    house(body, roof, door, Vector((-0.055, 0.002, 0.028)), 0.140, 0.150, 0.135, 0.208, 0.030, 0.012, still)
    house(body, roof, door, Vector((0.077, -0.002, 0.028)), 0.112, 0.138, 0.100, 0.160, 0.026, 0.010, still)
    for p in (lawn, body, roof):
        m.add(p)
    m.add(door)
    return m


def road() -> Model:
    """One plain rounded bar in the player's colour."""
    m = Model("Piece_road")
    bar = Soft("Road_Bar", "Seat_Colour")
    # drawn at its size on the board; the renderer squeezes X to 0.62 and widens the other way by 1.25
    fit = Matrix.Diagonal((1 / 0.62, 1 / 1.25, 1))
    rbox(bar, Vector((0, 0, -0.012)), 0.60, 0.150, 0.092, 0.040, 0.020, xf=fit, k=4)
    m.add(bar)
    return m


def robber() -> Model:
    m = Model("Piece_robber")
    p = Soft("Robber_Body", "Robber_Body")
    # measured off the front view: base 1.0 wide, body 0.76 to 0.40, head 0.67, 1.37 tall (base radius 0.125)
    lathe(p, [(0.119, 0, 0.75), (0.125, 0.007, 0.82), (0.125, 0.052, 0.92), (0.121, 0.061, 1.0), (0.112, 0.064, 1.0), (0.094, 0.065, 0.80)], 32, cap=False)
    lathe(p, [(0.095, 0.064, 0.78), (0.088, 0.095, 0.90), (0.070, 0.150, 0.96), (0.050, 0.205, 0.82)], 28, cap=False)
    zc, r, rows = 0.262, 0.084, 9
    a0 = -math.acos(0.050 / r)
    lathe(p, [(r * math.cos(lib.lerp(a0, math.pi / 2, i / rows)) + 1e-4, zc + r * math.sin(lib.lerp(a0, math.pi / 2, i / rows)), lib.lerp(0.80, 1.0, i / rows)) for i in range(rows + 1)], 28)
    m.add(p)
    return m


def port() -> Model:
    """A dock out at sea with an arm to each corner that may trade here. Origin: the middle of the tile's edge at the
    tile's underside, +X out to sea. Heights are the tile's own; the posts end just below its top, under a house."""
    m = Model("Harbour_port")
    wood, groove, gold = Soft("Port_Wood", "Port_Wood"), Part("Port_Groove", "Port_Groove", jitter=0.0, recalc=False), Soft("Port_Gold", "Port_Gold")
    iron, glow = Soft("Port_Iron", "Port_Iron"), Part("Port_Glow", "Port_Glow", jitter=0.0, recalc=False)
    rbox(wood, Vector((0.74, 0, 0.42)), 0.66, 0.76, 0.14, 0.12, 0.025)
    for x in (0.56, 0.74, 0.92):  # planks
        groove.f([groove.v(Vector((x + dx, dy, 0.5605))) for dx, dy in ((-0.006, -0.36), (0.006, -0.36), (0.006, 0.36), (-0.006, 0.36))])
    for s in (-1, 1):
        a, b = Vector((0.085, s * 0.455, 0)), Vector((0.52, s * 0.22, 0))
        d = b - a
        rbox(wood, (a + b) / 2 + Vector((0, 0, 0.47)), d.length, 0.10, 0.085, 0.015, 0.012, xf=Matrix.Rotation(math.atan2(d.y, d.x), 3, "Z"), k=1)
        for part, prof in ((wood, [(0.070, 0.42, 0.75), (0.070, 0.60, 0.95)]), (gold, [(0.076, 0.60, 0.85), (0.076, 0.635, 1.0), (0.066, 0.650, 1.0)])):
            rings = [part.ring(Vector((a.x, a.y, 0)), z, r, r, 16, 0, t) for r, z, t in prof]
            part.loft(rings)
            if part is gold:
                part.cap(rings[-1])
    foot = Vector((1.00, 0.30, 0.56))  # lantern
    for part, prof in ((iron, [(0.055, 0, 0.8), (0.055, 0.022, 1.0), (0.036, 0.024, 1.0)]), (glow, [(0.040, 0.024, 0.95), (0.040, 0.100, 1.0)]),
                       (iron, [(0.058, 0.098, 0.8), (0.058, 0.108, 1.0), (0.016, 0.142, 1.0), (0.014, 0.160, 1.0)])):
        rings = [part.ring(foot, z, r, r, 6, 0, t) for r, z, t in prof]
        part.loft(rings)
        part.cap(rings[-1])
    for p in (wood, groove, gold, iron, glow):
        m.add(p)
    return m


def sign() -> Model:
    """Gold hexagonal frame at unit size; the face is painted by the renderer (src/board/Ports.ts)."""
    m = Model("Harbour_sign")
    rim = Part("Sign_Rim", "Port_Gold", jitter=0.0, recalc=False)
    lathe(rim, [(0.98, 0, 0.75), (1.0, 0.03, 0.85), (1.0, 0.17, 0.95), (0.965, 0.21, 1.0), (0.915, 0.21, 1.0), (0.885, 0.15, 0.82)], 6, cap=False)
    m.add(rim)
    return m


BUILDERS = {"tokens/token_gold": lambda: token("gold"), "tokens/token_card": lambda: token("card"),
            "pieces/camp": camp, "pieces/town": town, "pieces/road": road, "pieces/robber": robber,
            "harbour/port": port, "harbour/sign": sign}


# Enlargement on top of the drawn sizes, so that the pieces read well on the board.
SCALE = {"pieces/camp": 1.0, "pieces/town": 1.28, "pieces/robber": 1.4}


def main() -> None:
    out = lib.BUILD / "pilot"
    for path, make in BUILDERS.items():
        lib.reset_scene()
        m = make()
        for ob in m.objects:
            ob.data.transform(Matrix.Scale(SCALE.get(path, 1.0), 4))
        box = [max(abs(v[i]) for _, v in m.vertices()) for i in range(3)]
        reach = max(math.hypot(v.x, v.y) for _, v in m.vertices())
        shown = sum(1 for _ in m.objects)
        print("PILOT_REPORT " + json.dumps({"model": path, "triangles": m.triangles(), "meshes": shown, "half_size": [round(b, 3) for b in box], "reach": round(reach, 3)}))
        m.export(out / "raw" / "contract" / f"{path}.glb")
        lib.save_blend(out / "blend" / f"{path.split('/')[1]}.blend")
        if path in ("pieces/camp", "pieces/town") and reach * 1.4 > 0.30:  # scenery starts 0.279 from the corner; only the eaves' corners may go past that
            raise SystemExit(f"{path} reaches {reach * 1.4:.3f} from its corner; too close to the scenery")


main()
