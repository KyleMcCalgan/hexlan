"""Number token: a hexagonal brass medallion with a dark, inset face (our own shape, not a round disc).

    blender --background --factory-startup --python scripts/blender/tokens.py [-- --render build/renders]

Unit size (hexagon circumradius 1, height 0.25); the renderer scales it. Corners point along +/-X so a
flat edge faces the camera. Parts (names are the contract with src/board/NumberToken.ts):
  Token_Rim   brass body
  Token_Face  the dark inset hexagon with planar UVs 0..1; the renderer paints the numeral and
              probability dots on it, so the numeral never overlaps the dots by construction.
"""
from __future__ import annotations

import sys
from pathlib import Path

from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import lib  # noqa: E402
from lib import Model, Part  # noqa: E402

FACE_R = 0.76
FACE_Z = 0.20


def hexring(part: Part, rho: float, z: float, s: float):
    return part.ring(Vector((0, 0, 0)), z, rho, rho, 6, 0.0, s)


def build() -> Model:
    m = Model("Token")
    rim = Part("Token_Rim", "Token_Rim", jitter=0.02)
    profile = [(1.0, 0.0, 0.7), (1.0, 0.16, 0.85), (0.93, 0.25, 1.0), (0.83, 0.25, 1.0), (FACE_R, FACE_Z, 0.8), (FACE_R, 0.12, 0.7)]
    rings = [hexring(rim, r, z, s) for r, z, s in profile]
    rim.loft(rings)
    floor_c = rim.v(Vector((0, 0, 0.12)), 0.7)
    for i in range(6):
        rim.f([floor_c, rings[-1][(i + 1) % 6], rings[-1][i]])
    rim.cap(rings[0], False)
    m.add(rim)

    face = Part("Token_Face", "Token_Face", jitter=0.0, uv_radius=FACE_R)
    c = face.v(Vector((0, 0, FACE_Z)), 1.0)
    ring = hexring(face, FACE_R, FACE_Z, 1.0)
    for i in range(6):
        face.f([c, ring[i], ring[(i + 1) % 6]])
    m.add(face)
    return m


def main() -> None:
    args = lib.cli()
    lib.reset_scene()
    m = build()
    report = {"model": "token", "triangles": m.triangles(), "objects": [o.name for o in m.objects]}
    if not args.no_export:
        m.export(Path(args.out) / "tokens" / "token.glb")
        lib.save_blend(Path(args.blend) / "token.blend")
    if args.render:
        lib.render_object(m, args.render, "token", "game,close,top", args.res, target=Vector((0, 0, 0.1)), dist=3.0)
    print("TOKEN_REPORT", report)


main()
