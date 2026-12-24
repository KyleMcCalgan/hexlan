"""What the scenes on the cards are built from: materials, simple shapes, the models of the 3D board, light and sky.

Blender only (5.1 tested). Z is up and the camera looks along +Y, so "back" is +Y. See scenes.py.
"""

from __future__ import annotations

import json
import math
import random

import bmesh
import bpy
from mathutils import Matrix, Vector, noise

MODELS: dict = {}
_materials: dict[str, bpy.types.Material] = {}


def lin(c: float) -> float:
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def rgb(colour: int) -> tuple[float, float, float, float]:
    return (*(lin(((colour >> s) & 255) / 255) for s in (16, 8, 0)), 1.0)


def load_models(path: str) -> None:
    with open(path, encoding="utf8") as f:
        MODELS.update(json.load(f))


def reset() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _materials.clear()


# ------------------------------------------------------------------------------------------ materials
def mat(name: str, colour: int, rough=0.6, metal=0.0, vary=0.10, bump=0.0, scale=9.0, glow=0.0, coat=0.0,
        sheen=0.0, light=0.0):
    """A painted miniature's surface: the colour drifts a little over the object, and edges can be grainy."""
    if name in _materials:
        return _materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    b.inputs["Coat Weight"].default_value = coat
    b.inputs["Coat Roughness"].default_value = 0.15
    b.inputs["Sheen Weight"].default_value = sheen
    b.inputs["Specular IOR Level"].default_value = 0.35
    base = rgb(colour)
    if glow:
        b.inputs["Emission Color"].default_value = base
        b.inputs["Emission Strength"].default_value = glow
    tex = nt.nodes.new("ShaderNodeTexCoord")
    n = nt.nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = scale
    n.inputs["Detail"].default_value = 4
    nt.links.new(tex.outputs["Object"], n.inputs["Vector"])
    vc = nt.nodes.new("ShaderNodeVertexColor")
    vc.layer_name = "Col"
    ramp = nt.nodes.new("ShaderNodeMapRange")
    ramp.inputs["From Min"].default_value = 0.3
    ramp.inputs["From Max"].default_value = 0.7
    ramp.inputs["To Min"].default_value = 1 - vary
    ramp.inputs["To Max"].default_value = 1 + vary
    nt.links.new(n.outputs["Fac"], ramp.inputs["Value"])
    mul = nt.nodes.new("ShaderNodeVectorMath")
    mul.operation = "SCALE"
    mul.inputs[0].default_value = base[:3]
    nt.links.new(ramp.outputs["Result"], mul.inputs["Scale"])
    nt.links.new(mul.outputs["Vector"], b.inputs["Base Color"])
    if light:
        b.inputs["Subsurface Weight"].default_value = light
        b.inputs["Subsurface Radius"].default_value = (0.2, 0.1, 0.05)
    if bump:
        bp = nt.nodes.new("ShaderNodeBump")
        bp.inputs["Strength"].default_value = bump
        bp.inputs["Distance"].default_value = 0.02
        nt.links.new(n.outputs["Fac"], bp.inputs["Height"])
        nt.links.new(bp.outputs["Normal"], b.inputs["Normal"])
    _materials[name] = m
    return m


def painted(name: str, rough=0.85, bump=0.0, scale=20.0):
    """Takes its colour from the 'Col' of every corner: the models of the board, and the ground."""
    if name in _materials:
        return _materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    b.inputs["Roughness"].default_value = rough
    b.inputs["Specular IOR Level"].default_value = 0.25
    vc = nt.nodes.new("ShaderNodeVertexColor")
    vc.layer_name = "Col"
    nt.links.new(vc.outputs["Color"], b.inputs["Base Color"])
    if bump:
        n = nt.nodes.new("ShaderNodeTexNoise")
        n.inputs["Scale"].default_value = scale
        bp = nt.nodes.new("ShaderNodeBump")
        bp.inputs["Strength"].default_value = bump
        bp.inputs["Distance"].default_value = 0.03
        nt.links.new(n.outputs["Fac"], bp.inputs["Height"])
        nt.links.new(bp.outputs["Normal"], b.inputs["Normal"])
    _materials[name] = m
    return m


# ------------------------------------------------------------------------------------------ shapes
def place(ob, at=(0, 0, 0), rot=(0, 0, 0), scale=1.0, parent=None):
    ob.location = Vector(at)
    ob.rotation_euler = tuple(math.radians(a) for a in rot)
    ob.scale = (scale,) * 3 if isinstance(scale, (int, float)) else scale
    if parent is not None:
        ob.parent = parent
    return ob


def add(name: str, bm, material, smooth=True, bevel=0.0, subdiv=0, segments=2):
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(material)
    me.polygons.foreach_set("use_smooth", [smooth] * len(me.polygons))
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    if bevel:
        mod = ob.modifiers.new("bevel", "BEVEL")
        mod.width, mod.segments, mod.limit_method, mod.angle_limit = bevel, segments, "ANGLE", math.radians(35)
        mod.harden_normals = True
    if subdiv:
        mod = ob.modifiers.new("subdiv", "SUBSURF")
        mod.levels = mod.render_levels = subdiv
    return ob


def group(at=(0, 0, 0), rot=(0, 0, 0), scale=1.0, parent=None):
    ob = bpy.data.objects.new("group", None)
    bpy.context.scene.collection.objects.link(ob)
    return place(ob, at, rot, scale, parent)


def box(size, material, bevel=0.02, taper=1.0, **where):
    """Stands on its origin."""
    bm = bmesh.new()
    x, y, z = size
    bot = [bm.verts.new((sx * x / 2, sy * y / 2, 0)) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    top = [bm.verts.new((sx * x / 2 * taper, sy * y / 2 * taper, z)) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    bm.faces.new(bot[::-1])
    bm.faces.new(top)
    for i in range(4):
        j = (i + 1) % 4
        bm.faces.new((bot[i], bot[j], top[j], top[i]))
    return place(add("box", bm, material, bevel=bevel), **where)


def lathe(profile, material, n=32, bevel=0.0, squash=1.0, smooth=True, subdiv=0, hoop=False, **where):
    """A round body from (radius, height) pairs, bottom to top. A hoop is open in the middle."""
    bm = bmesh.new()
    rings = []
    for r, z in profile:
        if r < 1e-5:
            rings.append([bm.verts.new((0, 0, z))])
        else:
            rings.append([bm.verts.new((r * math.cos(2 * math.pi * i / n), r * squash * math.sin(2 * math.pi * i / n), z))
                          for i in range(n)])
    for a, b in zip(rings, rings[1:] + rings[:1] if hoop else rings[1:]):
        for i in range(n):
            j = (i + 1) % n
            if len(a) == 1 and len(b) == 1:
                continue
            if len(a) == 1:
                bm.faces.new((a[0], b[j], b[i]))
            elif len(b) == 1:
                bm.faces.new((a[i], a[j], b[0]))
            else:
                bm.faces.new((a[i], a[j], b[j], b[i]))
    for ring, flip in ((rings[0], True), (rings[-1], False)):
        if len(ring) > 1 and not hoop:
            bm.faces.new(ring[::-1] if flip else ring)
    return place(add("lathe", bm, material, smooth=smooth, bevel=bevel, subdiv=subdiv), **where)


def ball(r, material, squash=(1, 1, 1), sub=4, rough=0.0, seed=0, smooth=True, **where):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1)
    for v in bm.verts:
        k = 1 + rough * noise.noise(v.co * 1.7 + Vector((seed * 7.3, seed, 0)))
        v.co = Vector((v.co.x * squash[0], v.co.y * squash[1], v.co.z * squash[2])) * r * k
    return place(add("ball", bm, material, smooth=smooth), **where)


def plate(points, depth, material, bevel=0.01, segments=3, **where):
    """A flat shape in the XZ plane, facing the camera (-Y), `depth` thick."""
    bm = bmesh.new()
    front = [bm.verts.new((x, -depth / 2, z)) for x, z in points]
    back = [bm.verts.new((x, depth / 2, z)) for x, z in points]
    bm.faces.new(front)
    bm.faces.new(back[::-1])
    for i in range(len(points)):
        j = (i + 1) % len(points)
        bm.faces.new((front[i], back[i], back[j], front[j]))
    return place(add("plate", bm, material, bevel=bevel, segments=segments, smooth=bevel > 0), **where)


def curve(points, r0, r1, material, n=12, steps=24, flat=1.0, shape=None, **where):
    """A round or flat strand through the points (Catmull-Rom), thinning from r0 to r1."""
    p = [Vector(q) for q in points]
    p = [p[0] * 2 - p[1], *p, p[-1] * 2 - p[-2]]
    path = []
    for i in range(1, len(p) - 2):
        for s in range(steps):
            t = s / steps
            path.append(0.5 * (2 * p[i] + (p[i + 1] - p[i - 1]) * t + (2 * p[i - 1] - 5 * p[i] + 4 * p[i + 1] - p[i + 2]) * t**2
                               + (3 * p[i] - p[i - 1] - 3 * p[i + 1] + p[i + 2]) * t**3))
    path.append(p[-2])
    bm = bmesh.new()
    up = Vector((0, 0, 1))
    first = (path[1] - path[0]).normalized()
    u = first.cross(up if abs(first.z) < 0.95 else Vector((1, 0, 0))).normalized()
    rings = []
    for i, q in enumerate(path):
        t = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized()
        u = (u - t * u.dot(t)).normalized()
        w = t.cross(u)
        k = i / (len(path) - 1)
        r = shape(k) if shape else r0 + (r1 - r0) * k
        rings.append([bm.verts.new(q + (u * math.cos(a) + w * math.sin(a) * flat) * max(r, 1e-4))
                      for a in (2 * math.pi * j / n for j in range(n))])
    for a, b in zip(rings, rings[1:]):
        for j in range(n):
            bm.faces.new((a[j], a[(j + 1) % n], b[(j + 1) % n], b[j]))
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])
    return place(add("curve", bm, material), **where)


def cloth(corner, right, down, material, wave, nx=30, ny=30, thick=0.012, cut=None, **where):
    """A hanging sheet: `wave(s, t)` moves each point off the plane; `cut(s, t)` tells which parts are missing."""
    bm = bmesh.new()
    c, r, d = Vector(corner), Vector(right), Vector(down)
    grid = [[bm.verts.new(c + r * (i / nx) + d * (j / ny) + Vector(wave(i / nx, j / ny))) for i in range(nx + 1)]
            for j in range(ny + 1)]
    for j in range(ny):
        for i in range(nx):
            if cut is None or not cut((i + 0.5) / nx, (j + 0.5) / ny):
                bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
    ob = add("cloth", bm, material)
    mod = ob.modifiers.new("thick", "SOLIDIFY")
    mod.thickness = thick
    return place(ob, **where)


def rounded(w, h, r, inset=0.0, n=10):
    """The outline of a card in the XZ plane, `inset` from its edge; always the same number of points."""
    w, h, r = w / 2 - inset, h / 2 - inset, max(r - inset, 0.004)
    out = []
    for cx, cz, start in ((w - r, h - r, 0), (-w + r, h - r, 90), (-w + r, -h + r, 180), (w - r, -h + r, 270)):
        for i in range(n + 1):
            a = math.radians(start + 90 * i / n)
            out.append((cx + r * math.cos(a), cz + r * math.sin(a)))
    return out


def moulding(outline, profile, material, hoop=True, **where):
    """A frame: `outline(inset)` swept with (inset, height towards the camera) pairs. Without hoop it is filled."""
    bm = bmesh.new()
    rings = [[bm.verts.new((x, -y, z)) for x, z in outline(inset)] for inset, y in profile]
    for a, b in zip(rings, rings[1:]):
        for i in range(len(a)):
            j = (i + 1) % len(a)
            bm.faces.new((a[i], a[j], b[j], b[i]))
    if not hoop:
        bm.faces.new(rings[-1])
    ob = add("moulding", bm, material)
    mod = ob.modifiers.new("edges", "EDGE_SPLIT")
    mod.split_angle = math.radians(40)
    return place(ob, **where)


def star_points(r, inner=0.5, n=5, turn=90.0):
    return [((r if i % 2 == 0 else r * inner) * math.cos(math.radians(turn + 180 * i / n)),
             (r if i % 2 == 0 else r * inner) * math.sin(math.radians(turn + 180 * i / n))) for i in range(2 * n)]


def hexagon(r, turn=90.0):
    return [(r * math.cos(math.radians(turn + 60 * i)), r * math.sin(math.radians(turn + 60 * i))) for i in range(6)]


def model(name: str, seat: int | None = None, tint=None, only=None, **where):
    """One of the board's own models. `seat` is the colour of the player; `tint(colour, point)` repaints it."""
    top = group(**where)
    for part in MODELS[name]:
        if only is not None and not only(part["material"]["name"]):
            continue
        me = bpy.data.meshes.new(part["name"])
        me.from_pydata(part["points"], [], part["faces"])
        base = part["material"]["colour"]
        if part["material"]["name"] == "Seat_Colour" and seat is not None:
            base = rgb(seat)[:3]
        col = me.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
        for i, c in enumerate(part["colours"]):
            out = [c[k] * base[k] for k in range(3)]
            if tint:
                out = tint(out, part["points"][i])
            col.data[i].color = (*out, 1)
        me.materials.append(painted("Board"))
        me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
        if part["normals"]:
            me.normals_split_custom_set_from_vertices(part["normals"])
        ob = bpy.data.objects.new(part["name"], me)
        bpy.context.scene.collection.objects.link(ob)
        ob.parent = top
    return top


def ground(size, cells, height, colour, at=(0, 0, 0), bump=0.25):
    """Land seen from the side: `height(x, y)`, and `colour(x, y, z)` as an sRGB number."""
    sx, sy = size
    nx, ny = cells
    bm = bmesh.new()
    layer = bm.loops.layers.float_color.new("Col")
    rows = []
    for j in range(ny + 1):
        row = []
        for i in range(nx + 1):
            x, y = (i / nx - 0.5) * sx + at[0], j / ny * sy + at[1]
            row.append(bm.verts.new((x, y, height(x, y) + at[2])))
        rows.append(row)
    for j in range(ny):
        for i in range(nx):
            f = bm.faces.new((rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i]))
            for loop in f.loops:
                c = colour(*loop.vert.co)
                loop[layer] = rgb(c) if isinstance(c, int) else (*c[:3], 1)
    return add("ground", bm, painted("Ground", 0.95, bump))


def mix(a: int, b: int, k: float):
    k = max(0.0, min(1.0, k))
    p, q = rgb(a), rgb(b)
    return tuple(p[i] + (q[i] - p[i]) * k for i in range(3))


def fbm(x, y, scale=1.0, seed=0.0):
    return noise.fractal(Vector((x * scale, y * scale, seed)), 1.0, 2.0, 4)


def smooth(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


# ------------------------------------------------------------------------------------------ scenery
def conifer(at, h, leaf, trunk, seed=0, tiers=4):
    rnd = random.Random(seed)
    top = group(at=at, rot=(rnd.uniform(-3, 3), rnd.uniform(-3, 3), rnd.uniform(0, 360)))
    lathe([(h * 0.055, 0), (h * 0.045, h * 0.3)], trunk, n=8, parent=top)
    for i in range(tiers):
        k = i / tiers
        r, z = h * (0.27 - 0.19 * k), h * (0.17 + 0.6 * k)
        lathe([(0, z + h * 0.05), (r, z), (r * 0.86, z + h * 0.05), (r * 0.3, z + h * 0.22), (0, z + h * 0.32)], leaf, n=9,
              smooth=False, rot=(0, 0, rnd.uniform(0, 360)), parent=top)
    return top


def cloud(at, w, material, seed=0, puffs=9, flat=0.55):
    rnd = random.Random(seed)
    top = group(at=at)
    for i in range(puffs):
        k = (i + 0.5) / puffs * 2 - 1
        r = w * (0.16 + 0.20 * (1 - k * k)) * rnd.uniform(0.8, 1.2)
        ball(r, material, squash=(1.15, 0.7, flat + 0.3), sub=3, at=(k * w * 0.62, rnd.uniform(-0.1, 0.1) * w, r * 0.35), parent=top)
    return top


def sea(z=0.0, colour=0x1C7FC4, deep=0x0E5FA8, size=400, waves=1.4):
    bpy.ops.mesh.primitive_plane_add(size=size, location=(0, size / 2 - 5, z))
    ob = bpy.context.object
    m = mat("Sea", colour, rough=0.22, vary=0.15, scale=0.9, bump=0.35)
    n = m.node_tree.nodes["Noise Texture"]
    n.inputs["Scale"].default_value = waves
    ob.data.materials.append(m)
    return ob


# ------------------------------------------------------------------------------------------ light, sky, camera
def sky(low: int, mid: int, high: int, horizon=0.4, sun=None, glow: int = 0xFFF3C4, power=1.0, rays=0, ray=0.0,
        ambient: int = 0xBFE0FF, strength=0.75, spread=0.55):
    """A painted sky behind everything: three colours from the horizon up, a glow round `sun` (a place in the
    picture, 0 to 1), and rays from it. The light it gives is one plain colour, `ambient`."""
    sc = bpy.context.scene
    world = bpy.data.worlds.new("Sky")
    world.use_nodes = True
    sc.world = world
    nt = world.node_tree
    nodes, links = nt.nodes, nt.links
    nodes.clear()

    def math_(op, a, b=None, clamp=False):
        n = nodes.new("ShaderNodeMath")
        n.operation, n.use_clamp = op, clamp
        for i, v in enumerate((a, b)):
            if v is None:
                continue
            if isinstance(v, (int, float)):
                n.inputs[i].default_value = v
            else:
                links.new(v, n.inputs[i])
        return n.outputs[0]

    tex = nodes.new("ShaderNodeTexCoord")
    sep = nodes.new("ShaderNodeSeparateXYZ")
    links.new(tex.outputs["Window"], sep.inputs[0])
    x, y = sep.outputs[0], sep.outputs[1]
    ramp = nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.interpolation = "EASE"
    e = ramp.color_ramp.elements
    e[0].position, e[0].color = horizon, rgb(low)
    e[1].position, e[1].color = 1.0, rgb(high)
    m = e.new((horizon + 1) / 2 - 0.05)
    m.color = rgb(mid)
    links.new(y, ramp.inputs[0])
    colour = ramp.outputs[0]
    if sun is not None:
        dx = math_("SUBTRACT", x, sun[0])
        dy = math_("MULTIPLY", math_("SUBTRACT", y, sun[1]), 1.5)
        dist = math_("SQRT", math_("ADD", math_("MULTIPLY", dx, dx), math_("MULTIPLY", dy, dy)))
        halo = math_("POWER", math_("SUBTRACT", 1, math_("DIVIDE", dist, spread), True), 1.8)
        amount = math_("MULTIPLY", halo, power)
        if rays:
            angle = math_("ARCTAN2", dy, dx)
            wave = math_("SINE", math_("MULTIPLY", angle, rays))
            beam = math_("MULTIPLY", math_("ADD", math_("MULTIPLY", wave, 6), 0.5, True), ray)
            fade = math_("SUBTRACT", 1, math_("DIVIDE", dist, 1.0), True)
            amount = math_("ADD", amount, math_("MULTIPLY", beam, fade))
        blend = nodes.new("ShaderNodeMix")
        blend.data_type = "RGBA"
        links.new(math_("MINIMUM", amount, 1), blend.inputs[0])
        links.new(colour, blend.inputs[6])
        blend.inputs[7].default_value = rgb(glow)
        colour = blend.outputs[2]
    seen = nodes.new("ShaderNodeBackground")
    links.new(colour, seen.inputs[0])
    given = nodes.new("ShaderNodeBackground")
    given.inputs[0].default_value = rgb(ambient)
    given.inputs[1].default_value = strength
    path = nodes.new("ShaderNodeLightPath")
    choose = nodes.new("ShaderNodeMixShader")
    links.new(path.outputs["Is Camera Ray"], choose.inputs[0])
    links.new(given.outputs[0], choose.inputs[1])
    links.new(seen.outputs[0], choose.inputs[2])
    out = nodes.new("ShaderNodeOutputWorld")
    links.new(choose.outputs[0], out.inputs[0])


def aim(ob, target):
    ob.rotation_euler = (Vector(target) - ob.location).to_track_quat("-Z", "Y").to_euler()
    return ob


def lamp(kind, at, target, energy, colour=0xFFFFFF, size=1.0):
    data = bpy.data.lights.new(kind, kind)
    data.energy = energy
    data.color = rgb(colour)[:3]
    if kind == "SUN":
        data.angle = math.radians(size)
    elif kind == "AREA":
        data.size = size
    else:
        data.shadow_soft_size = size
    ob = bpy.data.objects.new(kind, data)
    bpy.context.scene.collection.objects.link(ob)
    ob.location = Vector(at)
    return aim(ob, target)


def camera(at, target, lens=50, focus=None, fstop=4.0, shift=(0, 0)):
    data = bpy.data.cameras.new("Camera")
    data.lens, data.sensor_fit, data.sensor_height = lens, "VERTICAL", 36
    data.clip_end = 1000
    data.shift_x, data.shift_y = shift
    if focus is not None:
        data.dof.use_dof = True
        data.dof.focus_distance = (Vector(focus) - Vector(at)).length
        data.dof.aperture_fstop = fstop
    return look(data, at, target)


def flat_camera(height, at=(0, -10, 0)):
    """Straight on and without perspective, for the frame and the back."""
    data = bpy.data.cameras.new("Camera")
    data.type, data.ortho_scale, data.sensor_fit = "ORTHO", height, "VERTICAL"
    return look(data, at, (0, 0, 0))


def look(data, at, target):
    ob = bpy.data.objects.new("Camera", data)
    bpy.context.scene.collection.objects.link(ob)
    ob.location = Vector(at)
    bpy.context.scene.camera = ob
    return aim(ob, target)


def render(path: str, size, samples=96, clear=False, exposure=0.0):
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for kind in ("OPTIX", "CUDA", "HIP", "METAL", "ONEAPI"):
        try:
            prefs.compute_device_type = kind
        except TypeError:
            continue
        prefs.get_devices()
        if any(d.type == kind for d in prefs.devices):
            for d in prefs.devices:
                d.use = d.type == kind
            sc.cycles.device = "GPU"
            break
    sc.cycles.samples = samples
    sc.cycles.seed = 1
    sc.cycles.use_denoising = True
    sc.cycles.denoiser = "OPENIMAGEDENOISE"
    sc.cycles.max_bounces = 6
    sc.render.film_transparent = clear
    sc.render.resolution_x, sc.render.resolution_y = size
    sc.render.resolution_percentage = 100
    # The 3D board draws with the same tone curve (NeutralToneMapping).
    sc.view_settings.view_transform = "Khronos PBR Neutral"
    sc.view_settings.exposure = exposure
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA" if clear else "RGB"
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)


__all__ = [n for n in dir() if not n.startswith("_")]
