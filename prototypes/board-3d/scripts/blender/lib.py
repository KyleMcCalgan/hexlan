"""Shared helpers for the Hexlan Blender model scripts.

Run a model script headless, for example:

    blender --background --factory-startup --python scripts/blender/terrain.py -- --only timber

Everything here is plain bpy/bmesh, so the models are reproducible from source (no .blend is
checked in). Conventions, matching the renderer in src/board/:

* Blender is Z-up. The glTF exporter maps Blender +Z to glTF +Y (up) and Blender -Y to glTF +Z.
  A hex tile has a corner pointing along Blender -Y / +Y, which is "a vertex along +Z" in the viewer.
* Corner k of a hex is at angle 90 + 60k degrees, edge normals are at 0, 60, 120 ... degrees.
* "Front" (towards the default camera) is Blender -Y.
"""

from __future__ import annotations

import argparse
import json
import math
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from palette import MATERIALS  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]  # prototypes/board-3d
BUILD = ROOT / "build"

PLATEAU = 0.66  # height of the flat centre of a tile; the number token sits here
CLEAR_RADIUS = 0.45  # nothing may rise above the plateau inside this radius
APOTHEM = math.sqrt(3) / 2
TRIANGLE_BUDGET = 2500
# A camp or town stands on a tile corner (shared by three tiles). The town is the larger: its base plate is
# 0.2 * 1.4 across in the renderer, so decorations keep this far from every corner.
CORNER_CLEARANCE = 0.27


# ----------------------------------------------------------------------------- small maths
def lin(c: float) -> float:
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def rgb(hex_colour: int) -> tuple[float, float, float, float]:
    r, g, b = (hex_colour >> 16) & 255, (hex_colour >> 8) & 255, hex_colour & 255
    return (lin(r / 255), lin(g / 255), lin(b / 255), 1.0)


def hash01(*vals: float) -> float:
    x = math.sin(sum(v * (12.9898 + i * 7.233) for i, v in enumerate(vals))) * 43758.5453
    return x - math.floor(x)


def lerp(a: float, b: float, t: float) -> float:
    return a + (b - a) * t


def pol(r: float, deg: float, z: float = 0.0) -> Vector:
    a = math.radians(deg)
    return Vector((r * math.cos(a), r * math.sin(a), z))


def hex_radius(theta_deg: float, circumradius: float) -> float:
    """Distance from the centre to the boundary of a hexagon (corner at 90 degrees) at angle theta."""
    d = ((theta_deg - 90.0) % 60.0) - 30.0
    return circumradius * math.cos(math.radians(30)) / math.cos(math.radians(d))


def hex_inside(p: Vector, apothem: float) -> bool:
    return all(
        p.x * math.cos(math.radians(a)) + p.y * math.sin(math.radians(a)) <= apothem + 1e-6
        for a in range(0, 360, 60)
    )


# ----------------------------------------------------------------------------- materials
_materials: dict[str, bpy.types.Material] = {}


def material(name: str) -> bpy.types.Material:
    """A shared Principled material: base colour (palette) times the 'Col' vertex colour (a grey
    shade used for gradients), exported as baseColorFactor and COLOR_0."""
    if name in _materials and name in bpy.data.materials:
        return _materials[name]
    hex_colour, roughness, extra = MATERIALS[name]
    m = bpy.data.materials.new(name)
    m.use_backface_culling = True
    nt = m.node_tree
    assert nt is not None
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = extra.get("metallic", 0.0)
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.25
    vc = nt.nodes.new("ShaderNodeVertexColor")
    vc.layer_name = "Col"
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.blend_type = "MULTIPLY"
    mix.inputs[0].default_value = 1.0
    mix.inputs[6].default_value = rgb(hex_colour)
    nt.links.new(vc.outputs["Color"], mix.inputs[7])
    nt.links.new(mix.outputs[2], bsdf.inputs["Base Color"])
    if "emissive" in extra:
        bsdf.inputs["Emission Color"].default_value = rgb(hex_colour)
        bsdf.inputs["Emission Strength"].default_value = extra["emissive"]
    if "alpha" in extra:
        bsdf.inputs["Alpha"].default_value = extra["alpha"]
        m.surface_render_method = "BLENDED"
        m.use_backface_culling = False
    _materials[name] = m
    return m


# ----------------------------------------------------------------------------- geometry builder
class Part:
    """One mesh object (one material) built with bmesh. Every vertex carries a grey 'shade'
    (a multiplier on the material colour) so gradients and facet variation cost no textures."""

    def __init__(
        self,
        name: str,
        mat: str,
        smooth: bool = False,
        jitter: float = 0.05,
        recalc: bool = True,
        uv_radius: float | None = None,
    ):
        self.name, self.mat, self.smooth, self.jitter = name, mat, smooth, jitter
        self.recalc, self.uv_radius = recalc, uv_radius
        self.bm = bmesh.new()
        self.sh = self.bm.verts.layers.float.new("shade")

    # -- primitives ------------------------------------------------------------------------------
    def v(self, co: Vector, s: float = 1.0):
        vert = self.bm.verts.new(co)
        vert[self.sh] = s
        return vert

    def f(self, verts):
        try:
            return self.bm.faces.new(verts)
        except ValueError as err:
            if "exists" in str(err):  # a duplicate face is harmless; anything else (such as vertices from another
                return None  # part) is a modelling bug and must not pass silently
            raise

    def ring(self, c, z, rx, ry, n, rot, s, xf=None, off=(0.0, 0.0)):
        out = []
        for i in range(n):
            a = math.radians(rot + 360.0 * i / n)
            p = Vector((math.cos(a) * rx + off[0], math.sin(a) * ry + off[1], z))
            out.append(self.v(c + (xf @ p if xf else p), s))
        return out

    def copy_ring(self, ring, source: "Part"):
        """The same loop of vertices, created in this part (faces cannot use another part's vertices)."""
        return [self.v(v.co.copy(), v[source.sh]) for v in ring]

    def loft(self, rings, closed=True):
        for a, b in zip(rings, rings[1:]):
            n = len(a)
            for i in range(n if closed else n - 1):
                j = (i + 1) % n
                self.f([a[i], a[j], b[j], b[i]])

    def cap(self, ring, up=True):
        self.f(ring if up else list(reversed(ring)))

    def frustum(
        self, c, h, r0, r1, n=6, rot=0.0, s0=1.0, s1=1.0, caps=(True, True), xf=None,
        sq=(1.0, 1.0), top_off=(0.0, 0.0),
    ):
        """Prism / cone / pyramid. r1 = 0 makes an apex. `xf` tilts it about its base centre."""
        bot = self.ring(c, 0.0, r0 * sq[0], r0 * sq[1], n, rot, s0, xf)
        if r1 <= 1e-6:
            tp = Vector((top_off[0], top_off[1], h))
            apex = self.v(c + (xf @ tp if xf else tp), s1)
            for i in range(n):
                self.f([bot[i], bot[(i + 1) % n], apex])
            top = None
        else:
            top = self.ring(c, h, r1 * sq[0], r1 * sq[1], n, rot, s1, xf, top_off)
            self.loft([bot, top])
            if caps[1]:
                self.cap(top, True)
        if caps[0]:
            self.cap(bot, False)
        return bot, top

    def box(self, c, sx, sy, sz, rot=0.0, s0=1.0, s1=1.0, top_scale=1.0, xf=None):
        """Axis box centred on (c.x, c.y) standing on c.z; `top_scale` tapers it."""
        return self.frustum(
            c, sz, 0.7071, 0.7071 * top_scale, n=4, rot=45.0 + rot, s0=s0, s1=s1,
            xf=xf, sq=(sx, sy),
        )

    def blob(self, c, rx, ry, rz, sub=1, seed=0.0, jit=0.0, s0=1.0, s1=1.0, flat_bottom=0.0, xf=None):
        ret = bmesh.ops.create_icosphere(self.bm, subdivisions=sub, radius=1.0)
        for vert in ret["verts"]:
            p = vert.co.copy()
            if jit:
                k = 1.0 + jit * (hash01(p.x * 3.1, p.y * 5.7, p.z * 2.3, seed) - 0.5) * 2.0
                p *= k
            z01 = (p.z + 1.0) * 0.5
            if flat_bottom and p.z < -flat_bottom:
                p.z = -flat_bottom
            p = Vector((p.x * rx, p.y * ry, p.z * rz))
            if xf:
                p = xf @ p
            vert.co = c + p
            vert[self.sh] = lerp(s0, s1, max(0.0, min(1.0, z01)))
        return ret["verts"]

    def mound(self, c, rx, ry, h, n=12, rings=3, rot=0.0, s0=0.92, s1=1.0, power=1.3, seed=0.0, wobble=0.0, bend=0.0):
        """A soft dome (dune, hillock) with an elliptical footprint turned by `rot` degrees. `bend` curves the
        long axis into a crescent (positive bends the ends towards local +y)."""
        rz = Matrix.Rotation(math.radians(rot), 3, "Z")

        def place(x: float, y: float, z: float) -> Vector:
            y += bend * ry * (x / rx) ** 2
            return c + rz @ Vector((x, y, 0.0)) + Vector((0.0, 0.0, z))

        levels = []
        for k in range(rings):
            t = 1.0 - k / rings
            z = h * math.cos(t * math.pi / 2) ** power
            pts = []
            for i in range(n):
                a = 2 * math.pi * i / n
                w = 1.0 + wobble * (hash01(i, k, seed) - 0.5) * 2.0 if wobble else 1.0
                pts.append(self.v(place(math.cos(a) * rx * t * w, math.sin(a) * ry * t * w, z), lerp(s0, s1, 1 - t)))
            levels.append(pts)
        apex = self.v(place(0.0, 0.0, h), s1)
        self.loft(levels)
        for i in range(n):
            self.f([levels[-1][i], levels[-1][(i + 1) % n], apex])

    def prism_poly(self, pts, z0, z1, inset=0.0, s0=1.0, s1=1.0, caps=(True, True), c=Vector((0, 0, 0))):
        """Extrude a 2D polygon (list of (x, y)) from z0 to z1; the top shrinks by `inset`."""
        cx = sum(p[0] for p in pts) / len(pts)
        cy = sum(p[1] for p in pts) / len(pts)
        bot = [self.v(c + Vector((x, y, z0)), s0) for x, y in pts]
        top = [
            self.v(c + Vector((cx + (x - cx) * (1 - inset), cy + (y - cy) * (1 - inset), z1)), s1)
            for x, y in pts
        ]
        self.loft([bot, top])
        if caps[1]:
            self.cap(top, True)
        if caps[0]:
            self.cap(bot, False)

    def tube(self, pts, r0, r1=None, n=5, s0=1.0, s1=1.0, caps=True):
        """A round beam along a path of Vectors (parallel-transport frames)."""
        r1 = r0 if r1 is None else r1
        m = len(pts)
        tangents = []
        for i in range(m):
            a = pts[max(i - 1, 0)]
            b = pts[min(i + 1, m - 1)]
            tangents.append((b - a).normalized())
        u = tangents[0].cross(Vector((0, 0, 1)))
        if u.length < 1e-4:
            u = tangents[0].cross(Vector((0, 1, 0)))
        u.normalize()
        rings = []
        for i, p in enumerate(pts):
            t = tangents[i]
            u = (u - t * u.dot(t)).normalized()
            w = t.cross(u)
            k = i / max(m - 1, 1)
            r = lerp(r0, r1, k)
            s = lerp(s0, s1, k)
            ring = []
            for j in range(n):
                a = 2 * math.pi * j / n
                ring.append(self.v(p + (u * math.cos(a) + w * math.sin(a)) * r, s))
            rings.append(ring)
        self.loft(rings)
        if caps:
            self.cap(rings[0], False)
            self.cap(rings[-1], True)

    # -- finish --------------------------------------------------------------------------------------
    def finish(self, parent=None):
        bm = self.bm
        if self.recalc:
            bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        col = bm.loops.layers.float_color.new("Col")
        uv = bm.loops.layers.uv.new("UVMap") if self.uv_radius else None
        for face in bm.faces:
            cn = face.calc_center_median()
            j = 1.0 + (hash01(cn.x * 9.1, cn.y * 7.7, cn.z * 5.3) - 0.5) * 2.0 * self.jitter
            for loop in face.loops:
                s = max(0.0, min(1.0, loop.vert[self.sh] * j))
                loop[col] = (s, s, s, 1.0)
                if uv is not None:
                    r = self.uv_radius
                    loop[uv].uv = (0.5 + loop.vert.co.x / (2 * r), 0.5 + loop.vert.co.y / (2 * r))
        me = bpy.data.meshes.new(self.name)
        bm.to_mesh(me)
        bm.free()
        me.polygons.foreach_set("use_smooth", [self.smooth] * len(me.polygons))
        me.materials.append(material(self.mat))
        ob = bpy.data.objects.new(self.name, me)
        bpy.context.scene.collection.objects.link(ob)
        if parent is not None:
            ob.parent = parent
        return ob


class Model:
    """A named root Empty with Part children, exported as one GLB."""

    def __init__(self, name: str):
        self.name = name
        self.root = bpy.data.objects.new(name, None)
        bpy.context.scene.collection.objects.link(self.root)
        self.objects: list[bpy.types.Object] = []

    def add(self, part: Part) -> bpy.types.Object:
        ob = part.finish(self.root)
        self.objects.append(ob)
        return ob

    def triangles(self) -> int:
        n = 0
        for ob in self.objects:
            ob.data.calc_loop_triangles()
            n += len(ob.data.loop_triangles)
        return n

    def vertices(self):
        for ob in self.objects:
            for v in ob.data.vertices:
                yield ob, ob.matrix_world @ v.co

    def export(self, path: Path) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        bpy.ops.object.select_all(action="DESELECT")
        self.root.select_set(True)
        for ob in self.objects:
            ob.select_set(True)
        bpy.context.view_layer.objects.active = self.root
        bpy.ops.export_scene.gltf(
            filepath=str(path),
            export_format="GLB",
            use_selection=True,
            export_apply=True,
            export_vertex_color="ACTIVE",
            export_materials="EXPORT",
            export_cameras=False,
            export_lights=False,
            export_extras=False,
            export_animations=False,
            export_yup=True,
        )


# ----------------------------------------------------------------------------- validation
def validate_tile(model: Model, label: str) -> dict:
    """Checks the tile contract from the README and returns a report. Violations are listed."""
    problems: list[str] = []
    tris = model.triangles()
    if tris > TRIANGLE_BUDGET:
        problems.append(f"{tris} triangles > {TRIANGLE_BUDGET}")
    max_z, min_z, out_footprint, out_decor, in_clear = 0.0, 1e9, 0, 0, 0
    corners = [pol(1.0, 90 + 60 * k) for k in range(6)]
    nearest_corner, nearest_in = 9.0, ""
    for ob, p in model.vertices():
        if p.z > PLATEAU + 0.02:
            d = min((Vector((p.x, p.y, 0)) - cn).length for cn in corners)
            if d < nearest_corner:
                nearest_corner, nearest_in = d, ob.name
        max_z = max(max_z, p.z)
        min_z = min(min_z, p.z)
        if not hex_inside(p, 0.865):
            out_footprint += 1
        if p.z > PLATEAU + 0.01 and not hex_inside(p, 0.80):
            out_decor += 1  # decoration too close to an edge (roads and neighbours need room)
        if p.z > PLATEAU + 0.004 and math.hypot(p.x, p.y) < CLEAR_RADIUS:
            in_clear += 1
    if out_footprint:
        problems.append(f"{out_footprint} vertices outside the hex footprint")
    if out_decor:
        problems.append(f"{out_decor} decoration vertices within 0.066 of a tile edge")
    if in_clear:
        problems.append(f"{in_clear} vertices above the plateau inside the clear radius {CLEAR_RADIUS}")
    if nearest_corner < CORNER_CLEARANCE:
        problems.append(f"{nearest_in} comes within {nearest_corner:.3f} of a tile corner (needs {CORNER_CLEARANCE} for a town)")
    if min_z < -0.001:
        problems.append(f"geometry below the ground (min z {min_z:.3f})")
    return {
        "model": label,
        "triangles": tris,
        "max_height": round(max_z, 3),
        "corner_clearance": round(nearest_corner, 3),
        "objects": [o.name for o in model.objects],
        "problems": problems,
    }


def check_spots(spots: list[dict], label: str) -> list[str]:
    """Layout check for decorations given as dicts with x, y, r (footprint radius).
    They must stay out of the token area, inside the hex, off the corners and apart from each other."""
    problems = []
    corners = [pol(1.0, 90 + 60 * k) for k in range(6)]
    for s in spots:
        p = Vector((s["x"], s["y"], 0))
        r = s["r"]
        if p.length - r < CLEAR_RADIUS - 1e-6:
            problems.append(f"{label}:{s['n']} intrudes on the token area")
        for k in range(6):
            a = math.radians(60 * k)
            if p.x * math.cos(a) + p.y * math.sin(a) + r > 0.80:
                problems.append(f"{label}:{s['n']} too close to edge {k}")
        for k, cn in enumerate(corners):
            if (p - cn).length < 0.30 + r * 0.5:
                problems.append(f"{label}:{s['n']} too close to corner {k}")
    for i, a in enumerate(spots):
        for b in spots[i + 1 :]:
            d = math.hypot(a["x"] - b["x"], a["y"] - b["y"])
            if d < a["r"] + b["r"] - 0.01:
                problems.append(f"{label}: {a['n']} overlaps {b['n']} ({d:.2f} < {a['r'] + b['r']:.2f})")
    return problems


# ----------------------------------------------------------------------------- CLI and scene
def cli() -> argparse.Namespace:
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", default="", help="comma separated names to build (default: all)")
    ap.add_argument("--out", default=str(BUILD / "raw"), help="folder for raw GLBs")
    ap.add_argument("--blend", default=str(BUILD / "blend"), help="folder for .blend working files")
    ap.add_argument("--render", default="", help="folder for preview renders (skipped when empty)")
    ap.add_argument("--views", default="game,close,low,top", help="preview views")
    ap.add_argument("--res", default="640x480")
    ap.add_argument("--no-export", action="store_true")
    args = ap.parse_args(argv)
    for name in ("out", "blend", "render"):  # Blender resolves relative paths oddly: anchor them to the project
        v = getattr(args, name)
        if v and not Path(v).is_absolute():
            setattr(args, name, str(ROOT / v))
    return args


def save_blend(path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(path), compress=True)


def reset_scene() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _materials.clear()


# ----------------------------------------------------------------------------- preview rendering
def _look_at(ob, target: Vector) -> None:
    ob.rotation_euler = (target - ob.location).to_track_quat("-Z", "Y").to_euler()


def _plain_material(name: str, hex_colour: int, rough=0.9, metal=0.0) -> bpy.types.Material:
    m = bpy.data.materials.new(name)
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = rgb(hex_colour)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    return m


def _hex_prism(name: str, centre: Vector, radius: float, height: float, mat) -> bpy.types.Object:
    bm = bmesh.new()
    bot = [bm.verts.new(centre + pol(radius, 90 + 60 * i)) for i in range(6)]
    top = [bm.verts.new(centre + pol(radius, 90 + 60 * i, height)) for i in range(6)]
    for i in range(6):
        j = (i + 1) % 6
        bm.faces.new([bot[i], bot[j], top[j], top[i]])
    bm.faces.new(top)
    bm.faces.new(list(reversed(bot)))
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def render_tile_views(model: Model, out_dir: str, prefix: str, views: str, res: str, label: str = "") -> list[str]:
    """Renders the tile with the game's lighting, six neighbours, a stand-in number token, two camps and
    a road at the corners, so clipping, overhang and token clearance are visible. Dbg_ objects are never
    exported (only the model root hierarchy is)."""
    sc = bpy.context.scene
    dbg: list[bpy.types.Object] = []
    ground = _plain_material("Dbg_Sea", 0x6FB3C4)
    neighbour = _plain_material("Dbg_Neighbour", 0xA9BCA3)
    brass = _plain_material("Dbg_Brass", 0xC9A24A, 0.4, 0.5)
    dark = _plain_material("Dbg_Dark", 0x17323F)
    # Sea plane
    bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, -0.02))
    plane = bpy.context.object
    plane.data.materials.append(ground)
    dbg.append(plane)
    for k in range(6):
        c = pol(math.sqrt(3), 60 * k)
        dbg.append(_hex_prism(f"Dbg_Neighbour{k}", c, 0.99, PLATEAU, neighbour))
    # Stand-in token (radius 0.36 plus its rim) and pieces at corners / an edge.
    t = _hex_prism("Dbg_Token", Vector((0, 0, PLATEAU)), 0.38, 0.10, brass)
    dbg.append(t)
    dbg.append(_hex_prism("Dbg_TokenFace", Vector((0, 0, PLATEAU + 0.101)), 0.30, 0.004, dark))
    for k, seat in ((1, 0x2F62D8), (4, 0xE2502B)):
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        for v in bm.verts:
            v.co = Vector((v.co.x * 0.22, v.co.y * 0.22, v.co.z * 0.30 + 0.15))
        me = bpy.data.meshes.new("Dbg_Camp")
        bm.to_mesh(me)
        bm.free()
        me.materials.append(_plain_material(f"Dbg_Seat{k}", seat, 0.6))
        ob = bpy.data.objects.new("Dbg_Camp", me)
        ob.location = pol(1.0, 90 + 60 * k, PLATEAU)
        sc.collection.objects.link(ob)
        dbg.append(ob)
    a, b = pol(1.0, 90), pol(1.0, 30)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    length = (b - a).length * 0.62
    for v in bm.verts:
        v.co = Vector((v.co.x * length, v.co.y * 0.13, v.co.z * 0.06 + 0.03))
    me = bpy.data.meshes.new("Dbg_Road")
    bm.to_mesh(me)
    bm.free()
    me.materials.append(_plain_material("Dbg_Road", 0x2F62D8, 0.6))
    road = bpy.data.objects.new("Dbg_Road", me)
    road.location = ((a + b) / 2) + Vector((0, 0, PLATEAU))
    road.rotation_euler = (0, 0, math.atan2(b.y - a.y, b.x - a.x))
    sc.collection.objects.link(road)
    dbg.append(road)
    return _render(out_dir, prefix, views, res, Vector((0, 0, PLATEAU)), 4.4, label)


plain_material = _plain_material


def add_floor(hex_colour: int, z: float = 0.0, size: float = 60.0) -> None:
    """A big floor plane for previews (never part of an export)."""
    bpy.ops.mesh.primitive_plane_add(size=size, location=(0, 0, z - 0.001))
    bpy.context.object.data.materials.append(_plain_material("Dbg_Floor", hex_colour))


def render_scene(out_dir: str, prefix: str, views: str, res: str, target: Vector, dist: float) -> list[str]:
    return _render(out_dir, prefix, views, res, target, dist)


def render_object(model: Model, out_dir: str, prefix: str, views: str, res: str, target: Vector, dist: float) -> list[str]:
    add_floor(0xB9C7B0)
    return _render(out_dir, prefix, views, res, target, dist)


def setup_render(res: str) -> None:
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_EEVEE"
    sc.render.resolution_x, sc.render.resolution_y = (int(v) for v in res.split("x"))
    sc.render.resolution_percentage = 100
    sc.eevee.taa_render_samples = 48
    sc.eevee.use_shadows = True
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = "None"
    sc.view_settings.exposure = 0.0
    world = bpy.data.worlds.new("PreviewWorld")
    sc.world = world
    nt = world.node_tree
    assert nt is not None
    bg = nt.nodes["Background"]
    bg.inputs["Color"].default_value = (0.62, 0.80, 0.95, 1.0)
    bg.inputs["Strength"].default_value = 0.85
    sun = bpy.data.lights.new("Sun", "SUN")
    sun.energy = 3.2
    sun.angle = math.radians(2.5)
    sun.color = (1.0, 0.945, 0.84)
    so = bpy.data.objects.new("Sun", sun)
    sc.collection.objects.link(so)
    # The game's sun sits at glTF (9, 16, 7) = Blender (9, -7, 16): shine from there towards the origin.
    so.location = Vector((9, -7, 16))
    _look_at(so, Vector((0, 0, 0)))


def _render(out_dir, prefix, views, res, target: Vector, dist: float, label="") -> list[str]:
    sc = bpy.context.scene
    setup_render(res)
    cam_data = bpy.data.cameras.new("PreviewCam")
    cam_data.lens = 50
    cam_data.clip_end = 200
    cam = bpy.data.objects.new("PreviewCam", cam_data)
    sc.collection.objects.link(cam)
    sc.camera = cam
    presets = {  # elevation, azimuth (0 = from the front / camera side), distance factor
        "game": (53, 0, 1.0),
        "close": (36, 18, 0.62),
        "low": (20, -38, 0.8),
        "top": (89.5, 0, 0.9),
        "back": (38, 180, 0.9),
        "side": (10, 90, 0.8),
        "wide": (50, 25, 1.7),
    }
    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    paths = []
    for name in [v for v in views.split(",") if v]:
        el, az, k = presets[name]
        e, a = math.radians(el), math.radians(az)
        d = dist * k
        cam.location = target + Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))) * d
        _look_at(cam, target)
        sc.render.filepath = str(out / f"{prefix}_{name}.png")
        bpy.ops.render.render(write_still=True)
        paths.append(sc.render.filepath)
    print(json.dumps({"renders": paths}))
    return paths
