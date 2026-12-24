"""The pictures on the development cards, built and lit from scratch with the models of the 3D board.

    blender -b --factory-startup --python-exit-code 1 --python scenes.py -- models.json out-folder scale samples [names]

Run through tools/make-card-pictures.mjs. Everything is original: no downloads, no textures from elsewhere.
"""

from __future__ import annotations

import math
import random
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector

sys.dont_write_bytecode = True  # Blender does not listen to PYTHONDONTWRITEBYTECODE.
sys.path.insert(0, str(Path(__file__).resolve().parent))
from kit import *  # noqa: E402,F403

BRASS = ("Brass", 0xE8AE3C)
RED, BLUE, PINK, WHITE = 0xE2502B, 0x2F62D8, 0xD0409A, 0xF1EDE0


def brass():
    return mat("Brass", 0xF0B440, rough=0.28, metal=1.0, vary=0.06)


def steel():
    return mat("Steel", 0xE2E8F0, rough=0.32, metal=1.0, vary=0.06, scale=5)


def knight():
    """A knight stands guard over a town by the sea, while the robber slinks away behind."""
    sky(0xFFE3B0, 0x8FD0EE, 0x2F8FD6, horizon=0.36, sun=(0.78, 0.66), power=0.9, spread=0.6, ambient=0xE6F0FF, strength=0.95)
    lamp("SUN", (-5, -8, 8), (0, 0, 0), 3.4, 0xFFF0D6, 3)
    lamp("SUN", (6, 7, 5), (0, 0, 1), 4.5, 0xFFD08A, 3)
    lamp("AREA", (-3, -5, 1.6), (0, 0, 1.4), 190, 0xF4F8FF, 4)
    sea(-0.6)

    def height(x, y):
        return 0.65 * smooth(6.5, 2.5, math.hypot(x - 0.7, (y - 4.5) * 0.75)) + 0.06 * fbm(x, y, 0.6) - 1.15

    ground((16, 12), (90, 70), height, lambda x, y, z: mix(0xE2CC93, 0x5FAE4C, smooth(-0.55, -0.35, z + 0.08 * fbm(x, y, 3))), at=(0, -1, 0))
    model("town", RED, at=(1.75, 6.6, -0.52), rot=(0, 0, -25), scale=5.4)
    model("camp", RED, at=(-0.55, 8.2, -0.55), rot=(0, 0, 20), scale=4.8)
    model("robber", at=(-1.30, 4.6, -0.60), rot=(0, 0, 200), scale=2.0)
    far = mat("Far", 0x86A9CF, 1.0, vary=0.08, scale=2)
    for i, (x, h, w) in enumerate(((-9, 5.0, 6), (-3.5, 3.4, 5), (3, 4.4, 6), (9, 6.4, 7))):
        lathe([(w, 0), (w * 0.45, h * 0.55), (0, h)], far, n=7, smooth=False, at=(x, 34, -0.8), rot=(0, 0, i * 17))
    leaf, trunk = mat("Leaf", 0x1F7A5C, 0.85), mat("Trunk", 0x7A5A42)
    for i, (x, y, h) in enumerate(((2.7, 4.8, 1.5), (-2.3, 7.0, 1.7), (-2.9, 6.3, 1.4), (3.4, 6.6, 1.9), (2.9, 8.2, 1.6), (0.5, 8.8, 1.5))):
        conifer((x, y, -0.62), h, leaf, trunk, i)
    white = mat("Cloud", 0xFFFFFF, 1.0, vary=0.0, glow=0.25)
    cloud((-6.5, 26, 7.0), 5, white, 1)
    cloud((7.5, 30, 10.2), 6, white, 2)
    figure = group(at=(0, 0, 0), rot=(0, 0, 14))
    armour(figure)
    camera((0, -6.6, 1.55), (-0.04, 0, 1.12), 73, focus=(0, -0.4, 1.4), fstop=2.8)


def armour(top):
    s, b = steel(), brass()
    dark = mat("Slit", 0x12161C, 0.6)
    mail = mat("Mail", 0x5F6B78, 0.45, metal=0.9, bump=0.9, scale=60)
    crimson = mat("Crimson", 0xC4281A, 0.75, sheen=0.6, vary=0.12, scale=4)
    # Body: a cuirass over a red surcoat, with a belt.
    lathe([(0.50, -0.6), (0.47, 0.0), (0.36, 0.42), (0.35, 0.50)], crimson, squash=0.8, parent=top)
    lathe([(0.355, 0.44), (0.375, 0.46), (0.375, 0.55), (0.355, 0.57)], mat("Leather", 0x5B3A22, 0.6), squash=0.82, parent=top)
    lathe([(0.33, 0.5), (0.42, 0.72), (0.455, 0.92), (0.42, 1.08), (0.28, 1.19), (0.17, 1.24)], s, squash=0.8, subdiv=1, parent=top)
    plate(hexagon(0.075), 0.05, b, at=(0, -0.31, 0.505), parent=top)
    lathe([(0.20, 1.14), (0.235, 1.18), (0.235, 1.24), (0.19, 1.29)], b, squash=0.9, parent=top)
    # Great helm: a flat-topped barrel with a brass cross and a dark slit.
    helm = group(at=(0, 0, 1.19), rot=(2, 0, -10), scale=1.22, parent=top)
    lathe([(0.225, 0.0), (0.255, 0.05), (0.27, 0.28), (0.262, 0.42), (0.225, 0.52), (0.13, 0.585), (0, 0.60)], s, parent=helm)
    lathe([(0.274, 0.405), (0.282, 0.415), (0.279, 0.445), (0.268, 0.455)], b, parent=helm)
    for side in (-1, 1):
        for i in range(9):
            a = math.radians(-90 + side * (6 + i * 5.6))
            box((0.029, 0.02, 0.045), dark, bevel=0, at=(0.268 * math.cos(a), 0.268 * math.sin(a), 0.285), rot=(0, 0, math.degrees(a) + 90), parent=helm)
    box((0.05, 0.03, 0.40), b, bevel=0.008, at=(0, -0.266, 0.03), rot=(1, 0, 0), parent=helm)
    for i in range(-10, 11):
        a = math.radians(-90 + i * 5.6)
        box((0.032, 0.026, 0.030), b, bevel=0.004, at=(0.272 * math.cos(a), 0.272 * math.sin(a), 0.338), rot=(0, 0, math.degrees(a) + 90), parent=helm)
    for i in range(6):
        a = math.radians(-90 + (18 + (i % 3) * 13) * (1 if i < 3 else -1))
        for z in (0.11, 0.17):
            ball(0.012, dark, sub=2, at=(0.262 * math.cos(a), 0.262 * math.sin(a), z), parent=helm)
    # Plume: feathers that sweep back.
    lathe([(0.05, 0.58), (0.055, 0.62), (0.035, 0.68)], b, n=16, parent=helm)
    for i, (x, h, back) in enumerate(((0, 0.46, 0.30), (-0.09, 0.38, 0.34), (0.09, 0.38, 0.34), (-0.03, 0.30, 0.50), (0.05, 0.28, 0.48))):
        curve([(0, 0, 0.62), (x * 0.6, 0.0, 0.62 + h * 0.7), (x * 1.6 + 0.12, back * 0.5, 0.62 + h), (x * 2.6 + 0.34, back, 0.62 + h * 0.66), (x * 3 + 0.46, back * 1.1, 0.62 + h * 0.2)],
              0, 0, crimson, flat=0.55, shape=lambda k: 0.025 + 0.085 * math.sin(math.pi * min(1, k * 1.02)) ** 0.7, parent=helm)
    # Shoulders and arms.
    for side in (-1, 1):
        ball(0.20, s, squash=(1, 0.95, 0.85), at=(side * 0.47, 0, 1.04), rot=(0, side * 25, 0), parent=top)
        lathe([(0.185, -0.012), (0.20, 0), (0.185, 0.02)], b, at=(side * 0.51, 0, 0.965), rot=(0, side * 25, 0), parent=top)
    # The right arm holds a lance with a pennant, the left a shield.
    curve([(-0.52, 0, 0.98), (-0.63, -0.08, 0.76), (-0.60, -0.28, 0.70)], 0.105, 0.085, mail, parent=top)
    ball(0.115, s, at=(-0.60, -0.33, 0.70), parent=top)
    wood = mat("Lance", 0xF3E3C2, 0.5)
    lathe([(0.032, -1.4), (0.032, 2.0)], wood, n=16, at=(-0.60, -0.36, 0.6), rot=(0, -3, 0), parent=top)
    lathe([(0.0, 0), (0.05, 0.02), (0.06, 0.06), (0.0, 0.30)], b, n=4, at=(-0.705, -0.36, 2.59), rot=(0, -3, 0), parent=top)
    cloth((-0.68, -0.36, 2.40), (0.55, 0.45, 0.02), (0.02, 0, -0.42), mat("Pennant", 0x118A93, 0.75, sheen=0.5, vary=0.1, scale=4),
          lambda u, v: (0, 0.07 * math.sin(u * 7.5) * (0.3 + u), 0.05 * math.sin(u * 6 + 1) * u), cut=lambda u, v: u > 0.62 + 0.76 * abs(v - 0.5), nx=120, ny=80, parent=top)
    curve([(0.52, 0, 0.98), (0.62, -0.1, 0.78), (0.42, -0.34, 0.70)], 0.105, 0.09, mail, parent=top)
    shield(top, at=(0.36, -0.50, 0.70), rot=(-6, 4, 14))
    # Cape
    cloth((-0.44, 0.24, 1.14), (0.88, 0, 0), (0, 0.24, -1.7), crimson, lambda u, v: ((u - 0.5) * 0.75 * v, 0.07 * math.sin(u * 19) * (0.25 + v), 0), parent=top)


def shield(parent, at, rot):
    b = brass()
    blue = mat("Enamel", 0x0E7C86, 0.35, coat=0.6, vary=0.06, scale=3)
    top = group(at=at, rot=rot, parent=parent)

    def outline(w, h):
        side = [(w, h * 0.42), (w * 0.99, h * 0.05), (w * 0.86, -h * 0.22), (w * 0.52, -h * 0.46), (0, -h * 0.64)]
        return [(-w, h * 0.42), (0, h * 0.50), *side, *[(-x, z) for x, z in side[-2:0:-1]]]

    plate(outline(0.37, 0.92), 0.07, b, bevel=0.02, parent=top)
    plate(outline(0.32, 0.82), 0.09, blue, bevel=0.012, parent=top)
    ring = hexagon(0.17)
    plate(ring, 0.12, b, bevel=0.012, at=(0, 0, 0.02), parent=top)
    plate(hexagon(0.125), 0.135, blue, bevel=0.01, at=(0, 0, 0.02), parent=top)
    plate(star_points(0.105, 0.46), 0.165, b, bevel=0.008, at=(0, 0, 0.02), parent=top)


def wood_plank(size, at, parent, seed, tone="Plank", **kw):
    m = mat(f"{tone}{seed % 3}", (0xA8713F, 0x96622F, 0xB98049)[seed % 3], 0.75, vary=0.22, scale=6, bump=0.3)
    return box(size, m, bevel=0.018, at=at, parent=parent, **kw)


def road():
    """A paved road winds from a half-built end, with the tools still there, to a town on the hill."""
    sky(0xFFF0C8, 0x9ADCF2, 0x3E9FE0, horizon=0.62, sun=(0.42, 0.80), power=0.85, spread=0.5, ambient=0xCFE6FF, strength=0.7)
    lamp("SUN", (-7, 3, 7), (0, 3, 0), 4.6, 0xFFE2AE, 2)
    lamp("SUN", (4, -8, 6), (0, 0, 0), 1.1, 0xCFE4FF, 20)

    def middle(y):
        return 1.15 * math.sin((y - 0.4) * 0.72) * (1.15 - 0.055 * y) - 0.15

    def height(x, y):
        hill = 1.5 * smooth(5.5, 11.5, y) + 0.9 * smooth(1.2, 4.5, abs(x - middle(y))) * smooth(-1, 6, y)
        return hill * (1 + 0.25 * fbm(x, y, 0.35)) + 0.10 * fbm(x, y, 0.9) * smooth(0.4, 1.4, abs(x - middle(y)))

    def colour(x, y, z):
        near = abs(x - middle(y))
        grass = mix(0x3F8F45, 0x86BF4C, 0.5 + 0.9 * fbm(x, y, 0.8))
        k = smooth(0.62, 0.44, near + 0.10 * fbm(x, y, 3))
        soil = rgb(0xB98A57)
        return tuple(grass[i] + (soil[i] - grass[i]) * k for i in range(3))

    ground((16, 15), (180, 170), height, colour, at=(0, -3, 0))
    rnd = random.Random(4)
    stone = [mat(f"Paving{i}", c, 0.8, vary=0.12, bump=0.4, scale=8) for i, c in enumerate((0xE3D0A6, 0xD2BA8C, 0xC0A67A))]
    y = -0.35
    row = 0
    while y < 11.4:
        slope = (middle(y + 0.05) - middle(y - 0.05)) / 0.1
        turn = -math.degrees(math.atan(slope))
        long = 0.23
        count = 4
        for i in range(count):
            u = (i + 0.5) / count - 0.5 + (0.06 if row % 2 else -0.06)
            if y < 0.35 and rnd.random() < 0.62 - y:
                continue
            a = math.radians(turn)
            x0, y0 = middle(y) + u * 0.92 * math.cos(a), y + u * 0.92 * math.sin(a) * -1 * -1
            box((0.92 / count * 0.93, long * 0.9, 0.09), rnd.choice(stone), bevel=0.02, taper=0.94,
                at=(x0, y0, height(x0, y0) - 0.02 + rnd.uniform(0, 0.015)), rot=(rnd.uniform(-2, 2) , rnd.uniform(-2, 2), -turn + rnd.uniform(-3, 3)))
        y += long * math.cos(math.atan(slope)) * 1.0
        row += 1
    model("town", RED, at=(middle(11.6) + 0.1, 11.9, height(middle(11.9), 11.9) - 0.05), rot=(0, 0, 14), scale=6.4)
    model("camp", RED, at=(-1.9, 9.6, height(-1.9, 9.6) - 0.05), rot=(0, 0, 30), scale=4.6)
    leaf, light, trunk = mat("Leaf", 0x1F7A5C, 0.85), mat("LeafLight", 0x3C9C62, 0.85), mat("Trunk", 0x7A5A42)
    for i, (x, yy, h) in enumerate(((-2.1, 2.6, 1.7), (-2.7, 3.7, 2.1), (2.3, 4.9, 1.8), (3.0, 5.9, 2.2), (-3.2, 6.2, 2.2), (2.1, 8.8, 1.7),
                                    (3.4, 8.4, 2.2), (-3.9, 9.2, 2.2), (-3.0, 11, 2.0), (2.7, 11.2, 2.0), (2.9, 2.2, 1.6), (4.1, 11.8, 2.3))):
        conifer((x, yy, height(x, yy) - 0.05), h, leaf if i % 3 else light, trunk, i)
    grey = mat("Rock", 0x8E93A6, 0.9, bump=0.5)
    for i, (x, yy, r) in enumerate(((-1.35, 1.2, 0.24), (-1.65, 0.95, 0.16), (1.9, 3.2, 0.28), (-1.6, 5.2, 0.25))):
        ball(r, grey, sub=2, rough=0.6, seed=i, smooth=False, at=(x, yy, height(x, yy) + r * 0.2))
    white = mat("Cloud", 0xFFFFFF, 1.0, vary=0.0, glow=0.35)
    cloud((-7, 40, 17.5), 7, white, 1)
    cloud((8, 44, 20.5), 8, white, 2)
    # What is left to do: a barrow full of stones, a spade in the ground and a sign.
    barrow = group(at=(1.02, -0.05, height(1.02, -0.05) + 0.02), rot=(0, 0, 28), scale=0.92)
    iron = mat("Iron", 0x4B525E, 0.45, metal=0.8)
    tray = lathe([(0.36, 0.30), (0.52, 0.62), (0.545, 0.62), (0.50, 0.56)], mat("Tray", 0xC5402A, 0.5, vary=0.12), n=4, bevel=0.02, rot=(0, 0, 45), smooth=False, parent=barrow)
    tray.scale = (1.15, 0.85, 1)
    lathe([(0.23, -0.05), (0.25, -0.03), (0.25, 0.03), (0.23, 0.05)], iron, at=(-0.62, 0, 0.24), rot=(90, 0, 0), parent=barrow)
    for side in (-1, 1):
        curve([(-0.62, side * 0.10, 0.24), (-0.1, side * 0.24, 0.30), (0.95, side * 0.30, 0.56)], 0.032, 0.032, mat("Handle", 0xB98049, 0.7), parent=barrow)
        curve([(0.34, side * 0.25, 0.38), (0.40, side * 0.28, 0.0)], 0.03, 0.03, iron, parent=barrow)
    for i in range(13):
        box((0.21, 0.19, 0.13), rnd.choice(stone), bevel=0.025, at=(rnd.uniform(-0.3, 0.3), rnd.uniform(-0.2, 0.2), 0.52 + 0.022 * i),
            rot=(rnd.uniform(-25, 25), rnd.uniform(-25, 25), rnd.uniform(0, 90)), parent=barrow)
    spade = group(at=(-1.02, -0.20, height(-1.0, -0.2)), rot=(8, 14, -20), scale=1.05)
    lathe([(0.026, 0.1), (0.026, 0.98)], mat("Handle", 0xB98049, 0.7), n=12, parent=spade)
    curve([(-0.11, 0, 1.0), (0.11, 0, 1.0)], 0.032, 0.032, mat("Handle", 0xB98049, 0.7), parent=spade)
    plate([(-0.13, 0.22), (0.13, 0.22), (0.13, -0.08), (0, -0.22), (-0.13, -0.08)], 0.03, steel(), bevel=0.01, parent=spade)
    post = group(at=(1.62, 1.75, height(1.62, 1.75)), rot=(0, 0, -8), scale=1.15)
    wood_plank((0.10, 0.10, 1.15), (0, 0, 0), post, 1)
    plate([(-0.34, -0.12), (0.30, -0.12), (0.30, 0.12), (-0.34, 0.12), (-0.50, 0)], 0.06, mat("Sign", 0xE9C583, 0.7, vary=0.15), at=(0, -0.08, 0.88), rot=(0, 4, 0), parent=post)
    camera((0.1, -6.9, 4.5), (0.05, 2.1, 0.90), 47, focus=(0, 1.0, 0.3), fstop=2.0)


def log(at, rot, length, r, parent, seed=0):
    top = group(at=at, rot=rot, parent=parent)
    bark = mat("Bark", 0x7C4F2E, 0.9, vary=0.25, bump=0.8, scale=14)
    lathe([(r, 0), (r, length)], bark, n=20, bevel=0.01, parent=top)
    for i, c in enumerate((0xE9BE82, 0xC98F50, 0xEFC98F, 0xC98F50, 0xEFC98F)):
        k = 0.92 - i * 0.19
        lathe([(r * k, 0), (r * k, 0.004)], mat(f"Ring{i}", c, 0.8, vary=0.06), n=20, at=(0, 0, length + 0.001 + i * 0.002), parent=top)
    return top


def sheaf(at, rot, h, parent, seed=0, n=70):
    rnd = random.Random(seed)
    top = group(at=at, rot=rot, parent=parent)
    straw, ear = mat("Straw", 0xEDB93E, 0.8, vary=0.2), mat("Ear", 0xFFD460, 0.7, vary=0.15, scale=20)
    for i in range(n):
        a, k = rnd.uniform(0, 2 * math.pi), rnd.random() ** 0.5
        x, y = 0.10 * h * k * math.cos(a), 0.10 * h * k * math.sin(a)
        far = rnd.uniform(2.6, 3.5)
        tip = Vector((x * far, y * far, h * rnd.uniform(0.86, 1.04) - 0.10 * h * k))
        curve([(x * 1.9, y * 1.9, 0), (x * 0.8, y * 0.8, h * 0.42), tip], 0.010 * h, 0.008 * h, straw, n=5, steps=5, parent=top)
        out = Vector((x, y, 0)) * 1.3 + Vector((0, 0, 0.21 * h))
        curve([tip, tip + out * 0.5, tip + out + Vector((x, y, 0)) * 0.6], 0, 0, ear, n=6, steps=5, shape=lambda t: h * 0.026 * math.sin(math.pi * (0.12 + 0.86 * t)) ** 0.8, parent=top)
    lathe([(0.115 * h, 0.36 * h), (0.125 * h, 0.40 * h), (0.115 * h, 0.44 * h)], mat("Tie", 0xC4281A, 0.7), n=20, parent=top)
    return top


def sheep(at, rot, scale, parent=None):
    top = group(at=at, rot=rot, scale=scale, parent=parent)
    wool, face = mat("Wool", 0xFFF9EE, 0.95, vary=0.04, sheen=0.4, light=0.15), mat("Face", 0x4A3B39, 0.7)
    rnd = random.Random(3)
    for i in range(64):
        k = 1 - 2 * (i + 0.5) / 64
        a = i * 2.39996
        q = math.sqrt(1 - k * k)
        ball(rnd.uniform(0.105, 0.14), wool, sub=2, at=(0.36 * q * math.cos(a), 0.29 * q * math.sin(a), 0.46 + 0.27 * k), parent=top)
    ball(0.33, wool, sub=3, squash=(1.05, 0.85, 0.8), at=(0, 0, 0.46), parent=top)
    head = group(at=(0.0, -0.36, 0.60), rot=(-12, 0, 0), parent=top)
    ball(0.15, face, squash=(0.86, 1.05, 1.12), at=(0, -0.05, 0), parent=head)
    for side in (-1, 1):
        ball(0.075, face, squash=(1.35, 0.5, 0.55), at=(side * 0.17, 0.02, 0.05), rot=(0, side * 24, 0), parent=head)
        ball(0.034, mat("Eye", 0xFFFFFF, 0.3, vary=0), at=(side * 0.062, -0.175, 0.045), sub=3, parent=head)
        ball(0.018, mat("Pupil", 0x111111, 0.2, vary=0), at=(side * 0.060, -0.205, 0.043), sub=2, parent=head)
    for i in range(9):
        a = i * 2.4
        ball(0.07, wool, sub=2, at=(0.09 * math.cos(a) * (i / 9) ** 0.5, 0.0 + 0.07 * math.sin(a), 0.155 + 0.012 * (i % 3)), parent=head)
    return top


def rock(at, r, parent, seed):
    top = group(at=at, rot=(seed * 40, seed * 25, seed * 70), parent=parent)
    ball(r, mat("Ore", 0x7F8CA8, 0.5, metal=0.25, vary=0.15, bump=0.3), sub=1, rough=0.7, seed=seed, smooth=False, parent=top)
    return top


def plenty():
    """A harvest cart under a warm sky, heaped with all five resources."""
    sky(0xFFE9A8, 0xBFE0DC, 0x3B9BDA, horizon=0.38, sun=(0.5, 0.66), power=0.9, spread=0.7, glow=0xFFF6D0, rays=16, ray=0.16, ambient=0xFFE9C8, strength=0.7)
    lamp("SUN", (-5, -7, 8), (0, 0, 0), 3.2, 0xFFE6BC, 3)
    lamp("SUN", (5, 8, 6), (0, 0, 1), 4.0, 0xFFC25A, 3)
    lamp("AREA", (3, -5, 2.5), (0, 0, 1.0), 70, 0xDCEBFF, 4)

    def height(x, y):
        return 0.55 * smooth(3, 13, y) + 0.05 * fbm(x, y, 1.1)

    ground((22, 18), (120, 100), height, lambda x, y, z: mix(0xD79B33, 0xF2C654, 0.5 + 0.35 * math.sin(x * 5.2) + 0.5 * fbm(x, y, 2)) if y > 1.6 else mix(0x9DB04A, 0xC9A65A, 0.5 + fbm(x, y, 1.5)), at=(0, -4, 0))
    rnd = random.Random(8)
    ear, straw = mat("Ear", 0xFFD460, 0.7, vary=0.15, scale=20), mat("Straw", 0xEDB93E, 0.8, vary=0.2)
    for i in range(330):
        x, y = rnd.uniform(-4.2, 4.2), 1.9 + 5.5 * rnd.random() ** 1.6
        h = rnd.uniform(0.55, 0.75)
        z = height(x, y)
        lean = rnd.uniform(-0.1, 0.1)
        curve([(x, y, z), (x + lean, y, z + h), (x + lean * 1.8, y, z + h + 0.24)], 0, 0, ear if i % 4 else straw, n=5, steps=5,
              shape=lambda t: 0.012 if t < 0.55 else 0.05 * math.sin(math.pi * (t - 0.5) * 1.95) ** 0.8 + 0.004)
    leaf, trunk = mat("Leaf", 0x4B9A55, 0.85), mat("Trunk", 0x7A5A42)
    for i, (x, y) in enumerate(((-4.6, 10.5), (-3.7, 11.3), (4.3, 10.8), (5.1, 11.5), (3.4, 12))):
        conifer((x, y, height(x, y)), 1.9, leaf, trunk, i)
    model("town", RED, at=(-1.75, 12.2, height(-1.75, 12.2)), rot=(0, 0, 18), scale=5.5)
    cart = group(at=(0, 0, 0.15), rot=(0, 0, -13), scale=1.02)
    for i in range(3):
        wood_plank((2.0, 0.07, 0.19), (0, -0.52, 0.44 + i * 0.195), cart, i)
        wood_plank((2.0, 0.07, 0.19), (0, 0.52, 0.44 + i * 0.195), cart, i + 1)
        for side in (-1, 1):
            wood_plank((0.07, 1.0, 0.19), (side * 0.97, 0, 0.44 + i * 0.195), cart, i + 2)
    wood_plank((2.0, 1.04, 0.08), (0, 0, 0.40), cart, 1)
    iron = mat("Iron", 0x4B525E, 0.45, metal=0.8)
    for x in (-0.80, 0.80):
        wood_plank((0.12, 0.08, 0.72), (x, -0.57, 0.38), cart, 2)
        for z in (0.52, 0.92):
            ball(0.026, brass(), sub=2, at=(x, -0.62, z), parent=cart)
    for x in (-0.62, 0.62):
        for y in (-0.72, 0.72):
            wheel = group(at=(x, y, 0.32), rot=(90, 0, 11), parent=cart)
            rim = mat("Rim", 0xB4532A, 0.65, vary=0.15)
            profile = [(0.36, -0.045), (0.44, -0.045), (0.44, 0.045), (0.36, 0.045)]
            lathe(profile, rim, n=40, hoop=True, parent=wheel)
            lathe([(0.442, -0.05), (0.465, -0.05), (0.465, 0.05), (0.442, 0.05)], iron, n=40, hoop=True, parent=wheel)
            for s in range(8):
                box((0.055, 0.045, 0.37), rim, bevel=0.01, rot=(90, 0, s * 45), parent=wheel)
            lathe([(0.095, -0.08), (0.095, 0.07), (0.05, 0.11)], brass(), n=20, parent=wheel)
    # The load, from the back to the front.
    for i, (x, y, tilt, h) in enumerate(((-0.42, 0.28, -15, 1.42), (0.05, 0.36, 0, 1.62), (0.50, 0.28, 15, 1.42))):
        sheaf((x, y, 0.78), (4, tilt, 0), h, cart, i)
    for i, (x, z) in enumerate(((-0.80, 1.10), (-0.53, 1.08), (-0.67, 1.32))):
        log((x, 0.45, z), (90, 0, 4), 1.02, 0.135, cart, i)
    sheep((0.02, -0.02, 0.90), (0, 0, 8), 0.98, cart)
    clay = [mat(f"Brick{i}", c, 0.8, vary=0.12, bump=0.35) for i, c in enumerate((0xD2553A, 0xBE4630, 0xDE6A48))]
    for layer in range(3):
        for i in range(3 - layer):
            for j in range(2):
                box((0.25, 0.30, 0.125), clay[(i + j + layer) % 3], bevel=0.018, at=(0.40 + i * 0.262 + layer * 0.13, -0.32 + j * 0.32, 1.0 + layer * 0.13),
                    rot=(0, 0, rnd.uniform(-4, 4)), parent=cart)
    for i, (x, y, z, r) in enumerate(((-0.30, -0.38, 1.06, 0.15), (-0.55, -0.36, 1.05, 0.13), (0.20, -0.42, 1.05, 0.13), (-0.78, -0.36, 1.03, 0.12), (-0.06, -0.44, 1.04, 0.12))):
        rock((x, y, z), r, cart, i + 1)
    camera((0, -7.4, 2.45), (0.0, 0, 1.13), 69, focus=(0, -0.5, 1.2), fstop=1.6)


def sack(at, rot, scale, parent=None, seed=0):
    top = group(at=at, rot=rot, scale=scale, parent=parent)
    cloth_ = mat("Sack", 0xE2BE85, 0.95, vary=0.12, bump=0.5, scale=30)
    lathe([(0.0, 0), (0.24, 0.01), (0.33, 0.10), (0.345, 0.26), (0.28, 0.43), (0.13, 0.53), (0.085, 0.57), (0.12, 0.62), (0.17, 0.69), (0.12, 0.70), (0.0, 0.68)], cloth_, squash=0.86, subdiv=1, n=18, parent=top)
    lathe([(0.095, 0.545), (0.112, 0.565), (0.095, 0.59)], mat("Cord", 0x9B2C5E, 0.7), n=20, squash=0.88, parent=top)
    plate(hexagon(0.135), 0.03, brass(), bevel=0.012, at=(0, -0.293, 0.24), rot=(3, 0, 0), parent=top)
    plate(hexagon(0.088), 0.04, mat("Seal", 0x7A2A86, 0.4, coat=0.6), bevel=0.008, at=(0, -0.296, 0.24), rot=(3, 0, 0), parent=top)
    return top


def monopoly():
    """A merchant with the key to the market, behind everything he has bought up."""
    sky(0xFFB36B, 0xC05A9A, 0x40306F, horizon=0.36, sun=(0.24, 0.60), power=0.95, spread=0.55, glow=0xFFD98A, ambient=0xB9A6E8, strength=0.55)
    lamp("SUN", (-6, 6, 4), (0, 0, 1), 4.2, 0xFFA552, 3)
    lamp("AREA", (-2.6, -5, 3.4), (0, 0, 1.0), 330, 0xFFE4BD, 2.2)
    lamp("AREA", (4, -3, 2), (0, 0, 1.0), 80, 0xA48BFF, 3)
    sea(-0.4, 0x5A3E93, waves=1.6)
    deck = group()
    for i in range(14):
        wood_plank((0.62, 14, 0.12), (-4.2 + i * 0.64, 3.0, -0.12), deck, i, tone="Deck")
    # Warehouses along the quay, and a ship.
    for i, (x, y, rot, scale) in enumerate(((2.75, 5.4, -28, 5.6), (2.2, 8.2, -20, 5.6))):
        model("town", 0x6E3B96, at=(x, y, 0), rot=(0, 0, rot), scale=scale)
    ship = group(at=(-2.45, 13, -0.4), rot=(0, 0, 20), scale=1.35)
    hull = lathe([(0.35, 0), (0.62, 0.45), (0.70, 0.62)], mat("Hull", 0x7A4427, 0.7), n=24, parent=ship)
    hull.scale = (1.9, 0.7, 1)
    lathe([(0.04, 0.5), (0.03, 2.9)], mat("Hull", 0x7A4427, 0.7), n=10, parent=ship)
    cloth((-0.75, -0.05, 2.6), (1.5, 0, 0), (0, 0, -1.55), mat("Sail", 0xFFDDB0, 0.9, glow=0.45), lambda u, v: (0, -0.35 * math.sin(math.pi * v) * math.sin(math.pi * u), 0), parent=ship)
    plate(hexagon(0.42), 0.03, mat("Sign", 0x7A2A86, 0.8, glow=0.15), at=(0.02, -0.52, 1.85), parent=ship)
    merchant(group(at=(0.0, 0.25, 0.32), rot=(0, 0, 0), scale=1.02))
    # All of one thing.
    for i, (x, y, z, turn, k) in enumerate(((-0.78, -0.30, 0, 12, 1.12), (0.0, -0.62, 0, -4, 1.18), (0.80, -0.32, 0, -14, 1.12), (-0.42, -0.10, 0.46, 6, 1.0), (0.44, -0.08, 0.46, -8, 1.0),
                                            (-1.45, 0.35, 0, 20, 1.1), (1.45, 0.4, 0, -20, 1.1), (-1.12, 0.38, 0.52, 10, 1.0), (1.14, 0.42, 0.52, -10, 1.0))):
        sack((x, y, z), (0, 0, turn), k, seed=i)
    camera((0, -7.4, 2.0), (0, 0, 1.13), 78, focus=(0, -0.3, 1.4), fstop=1.6)


def merchant(top):
    velvet = mat("Velvet", 0x6B2A8C, 0.8, sheen=0.8, vary=0.14, scale=4)
    dark = mat("Dark velvet", 0x43185E, 0.8, sheen=0.8, vary=0.12, scale=4)
    skin = mat("Skin", 0xE9A97C, 0.6, vary=0.04, light=0.25)
    fur = mat("Fur", 0xFFF4E0, 0.95, vary=0.06, sheen=0.5)
    hair = mat("Hair", 0x5B2E17, 0.75, vary=0.15, scale=12)
    b = brass()
    lathe([(0.62, 0), (0.66, 0.30), (0.62, 0.62), (0.50, 0.88), (0.32, 1.03), (0.18, 1.08)], velvet, squash=0.85, subdiv=1, parent=top)
    for i in range(22):
        a = 2 * math.pi * i / 22
        ball(0.105, fur, sub=2, rough=0.3, seed=i, at=(0.36 * math.cos(a), 0.29 * math.sin(a), 0.985 + 0.02 * (i % 2)), parent=top)
    # A chain of office.
    for i in range(17):
        k = i / 16 * 2 - 1
        ball(0.036, b, sub=2, squash=(1.2, 0.8, 1), at=(0.36 * k, -0.42 - 0.15 * (1 - k * k), 0.86 - 0.24 * (1 - k * k)), parent=top)
    plate(star_points(0.115, 0.5), 0.05, b, at=(0, -0.63, 0.54), rot=(-8, 0, 0), parent=top)
    head = group(at=(0, -0.05, 1.27), rot=(4, 0, 6), parent=top)
    ball(0.265, skin, squash=(0.98, 0.95, 1.05), parent=head)
    ball(0.066, skin, at=(0, -0.265, -0.005), squash=(0.95, 1, 0.95), parent=head)
    for side in (-1, 1):
        ball(0.052, mat("Eye", 0xFFFFFF, 0.3, vary=0), at=(side * 0.095, -0.215, 0.065), squash=(1, 0.6, 1), parent=head)
        ball(0.028, mat("Pupil", 0x1A1010, 0.2, vary=0), at=(side * 0.090, -0.243, 0.060), sub=3, parent=head)
        curve([(side * 0.035, -0.258, 0.118), (side * 0.10, -0.25, 0.155), (side * 0.165, -0.205, 0.135)], 0.022, 0.012, hair, parent=head)
        ball(0.06, mat("Cheek", 0xE58A66, 0.6, vary=0.03), at=(side * 0.145, -0.195, -0.045), squash=(1, 0.5, 0.8), parent=head)
        curve([(0, -0.285, -0.075), (side * 0.11, -0.275, -0.095), (side * 0.22, -0.23, -0.06), (side * 0.27, -0.20, 0.03)], 0, 0, hair, shape=lambda k: 0.045 * (1 - k) ** 0.6 + 0.008, parent=head)
        ball(0.055, skin, at=(side * 0.265, 0.0, 0.0), squash=(0.6, 0.8, 1.1), parent=head)
    curve([(0, -0.215, -0.17), (0, -0.25, -0.26), (0, -0.235, -0.36)], 0, 0, hair, shape=lambda k: 0.075 * (1 - k) ** 0.8 + 0.006, parent=head)
    # A wide velvet hat with a feather.
    hat = group(at=(0, 0.0, 0.15), rot=(-7, -9, 0), parent=head)
    lathe([(0.0, 0.0), (0.47, 0.03), (0.50, 0.06), (0.47, 0.085), (0.29, 0.09)], dark, n=40, subdiv=1, parent=hat)
    lathe([(0.285, 0.07), (0.30, 0.10), (0.30, 0.135), (0.285, 0.16)], b, n=40, parent=hat)
    lathe([(0.27, 0.12), (0.37, 0.24), (0.35, 0.36), (0.18, 0.42), (0, 0.43)], velvet, n=40, subdiv=1, parent=hat)
    plate(hexagon(0.075), 0.05, b, at=(0.17, -0.27, 0.14), rot=(0, 0, 32), parent=hat)
    curve([(0.19, -0.27, 0.15), (0.32, -0.22, 0.40), (0.52, -0.05, 0.52), (0.72, 0.10, 0.42)], 0, 0, fur, flat=0.35, shape=lambda k: 0.018 + 0.085 * math.sin(math.pi * k ** 0.8) ** 0.8, parent=hat)
    # One arm on the sacks, the other holds up the key.
    curve([(0.46, 0, 0.80), (0.72, -0.22, 0.66), (0.62, -0.50, 0.84)], 0.18, 0.15, velvet, parent=top)
    ball(0.15, fur, sub=3, rough=0.25, at=(0.62, -0.50, 0.86), squash=(1, 1, 0.6), parent=top)
    ball(0.105, skin, at=(0.62, -0.53, 0.98), parent=top)
    curve([(-0.46, 0, 0.80), (-0.70, -0.25, 0.60), (-0.46, -0.52, 0.62)], 0.18, 0.15, velvet, parent=top)
    ball(0.14, fur, sub=3, rough=0.25, at=(-0.42, -0.52, 0.62), squash=(0.6, 1, 1), parent=top)
    ball(0.10, skin, at=(-0.31, -0.54, 0.61), parent=top)
    key = group(at=(0.62, -0.62, 0.86), rot=(0, 9, 0), scale=1.12, parent=top)
    lathe([(0.035, -0.12), (0.035, 0.50)], b, n=16, parent=key)
    for i in range(6):
        a, c = math.radians(90 + 60 * i), math.radians(150 + 60 * i)
        curve([(0.165 * math.cos(a), 0, 0.68 + 0.165 * math.sin(a)), (0.165 * math.cos(c), 0, 0.68 + 0.165 * math.sin(c))], 0.036, 0.036, b, steps=2, parent=key)
        ball(0.045, b, sub=3, at=(0.165 * math.cos(a), 0, 0.68 + 0.165 * math.sin(a)), parent=key)
    lathe([(0.05, 0.44), (0.065, 0.47), (0.05, 0.50)], b, n=16, parent=key)


def point():
    """A golden star on a monument, with the sun coming up behind it."""
    sky(0xFFF0B8, 0x4DB6D6, 0x11609F, horizon=0.18, sun=(0.5, 0.63), power=1.0, spread=0.62, glow=0xFFF3BE, rays=18, ray=0.42, ambient=0xCFE8FF, strength=0.75)
    lamp("SUN", (-4, -8, 7), (0, 0, 0), 3.4, 0xFFEDCB, 3)
    lamp("SUN", (3, 8, 5), (0, 0, 1), 3.5, 0xFFD27A, 3)
    lamp("AREA", (4, -5, 1.5), (0, 0, 1.6), 110, 0xBFE3FF, 3)
    sea(-0.55)
    ground((9, 8), (70, 60), lambda x, y: 0.55 * smooth(4.2, 2.0, math.hypot(x, y - 1.2)) - 0.65 + 0.06 * fbm(x, y, 0.8),
           lambda x, y, z: mix(0xE8D49C, 0x63B04C, smooth(-0.48, -0.30, z + 0.05 * fbm(x, y, 3))), at=(0, -3, 0))
    marble, shade = mat("Marble", 0xF6EFE2, 0.45, vary=0.07, scale=3), mat("Marble shade", 0xDCCFB8, 0.5, vary=0.07, scale=3)
    b = brass()
    for i, (r, z, h) in enumerate(((1.02, -0.15, 0.20), (0.82, 0.05, 0.18), (0.62, 0.23, 0.18))):
        lathe([(r, z), (r, z + h)], shade if i % 2 else marble, n=6, bevel=0.03, rot=(0, 0, 30))
    lathe([(0.40, 0.41), (0.40, 0.55), (0.33, 0.62)], marble, n=6, bevel=0.02, rot=(0, 0, 30))
    lathe([(0.29, 0.60), (0.25, 1.32)], marble, n=6, bevel=0.03, rot=(0, 0, 30))
    lathe([(0.27, 0.70), (0.33, 0.72), (0.33, 0.78), (0.27, 0.80)], b, n=6, bevel=0.01, rot=(0, 0, 30))
    lathe([(0.25, 1.28), (0.38, 1.40), (0.42, 1.42), (0.42, 1.50), (0.30, 1.53)], marble, n=6, bevel=0.02, rot=(0, 0, 30))
    lathe([(0.16, 1.50), (0.21, 1.56), (0.11, 1.66), (0.07, 1.80), (0.07, 2.2)], b, n=24)
    gold = mat("Star", 0xFFC22E, 0.34, metal=1.0, vary=0.04)
    star = group(at=(0, 0, 2.42), rot=(0, 0, 9))
    facets(star, 0.80, 0.38, 0.20, gold)
    leaf = mat("Laurel", 0x3E9A4B, 0.55, vary=0.2)
    for side in (-1, 1):
        path = [(side * 0.98 * math.sin(a), 0.10, 2.40 - 0.98 * math.cos(a)) for a in (math.radians(12 + 15 * i) for i in range(9))]
        curve(path, 0.026, 0.012, b)
        for i in range(9):
            a = math.radians(16 + 14.5 * i)
            for way in (-1, 1):
                x, z = side * 0.98 * math.sin(a), 2.40 - 0.98 * math.cos(a)
                along = -math.degrees(a) * side + 90 * side
                ob = ball(0.125, leaf, sub=3, squash=(1, 0.22, 0.40), at=(x, 0.06, z), rot=(0, 0, 0))
                lean = math.radians(-side * math.degrees(a) * -1 + 0) * 0
                direction = Vector((side * math.cos(a), 0, math.sin(a))) + Vector((side * math.sin(a), 0, -math.cos(a))) * way * 0.62
                direction.normalize()
                ob.rotation_euler = (0, -math.atan2(direction.z, direction.x), lean)
                ob.location += direction * 0.115
    for i, (x, y, c) in enumerate(((-1.22, 0.35, RED), (1.22, 0.35, BLUE), (-0.86, 1.5, WHITE), (0.86, 1.5, PINK))):
        h = 1.55
        lathe([(0.03, 0), (0.025, h)], mat("Pole", 0xE9D8B4, 0.5), n=10, at=(x, y, -0.15))
        ball(0.055, b, sub=3, at=(x, y, h - 0.12))
        cloth((x, y, h - 0.20), (0.40 * (-1 if x > 0 else 1), 0.10, 0.03), (0, 0, -0.62), mat(f"Flag{i}", c, 0.8, sheen=0.4),
              lambda u, v: (0, 0.05 * math.sin(u * 8) * u, 0.03 * math.sin(u * 5)), cut=lambda u, v: v > 0.70 + 0.6 * abs(u - 0.5), nx=90, ny=120)
    white = mat("Cloud", 0xFFFFFF, 1.0, vary=0.0, glow=0.3)
    for i, (x, z, w) in enumerate(((-5.2, 1.6, 3.6), (5.4, 2.6, 4.2), (4.0, 0.6, 3.0), (-4.2, 0.2, 2.6))):
        cloud((x, 22, z), w, white, i)
    camera((0, -8.2, 1.45), (0, 0, 1.60), 72, focus=(0, -0.2, 2.4), fstop=2.0)


def facets(parent, r, inner, depth, material):
    """A star cut like a gem: ridges run from the middle to every corner, front and back."""
    bm = bmesh.new()
    rim = [bm.verts.new((x, 0, z)) for x, z in star_points(r, inner / r * 1.18)]
    for y in (-depth, depth):
        tip = bm.verts.new((0, y, 0))
        for i in range(len(rim)):
            bm.faces.new((rim[i], rim[(i + 1) % len(rim)], tip))
    return place(add("star", bm, material, smooth=False, bevel=0.012), parent=parent)


# ------------------------------------------------------------------------------------------ the card itself
W, H, R = 2.0, 3.0, 0.20


def studio():
    """Soft light from the top left on metal; a dark side gives the brass its edges."""
    sky(0x6B5230, 0xE8D9B8, 0xFFFFFF, horizon=0.0, ambient=0xFFF3DF, strength=1.0)
    lamp("AREA", (-3.5, -4, 5), (0, 0, 0.4), 520, 0xFFF6E4, 3)
    lamp("AREA", (4, -3, -3), (0, 0, 0), 90, 0xFFC98A, 2)
    lamp("SUN", (-3, -5, 6), (0, 0, 0), 1.6, 0xFFFFFF, 5)
    flat_camera(H)


def gold():
    return mat("Gold", 0xFFC63F, rough=0.34, metal=0.85, vary=0.05, scale=3)


def enamel():
    return mat("Dark enamel", 0x04343C, 0.6, vary=0.18, scale=1.5)


def arch(start, end, low, rise, n=7):
    """The profile of a half-round bar."""
    return [(start + (end - start) * i / n, low + rise * math.sin(math.pi * i / n)) for i in range(n + 1)]


def border(edge):
    """A brass rim, a channel of enamel and a fine inner rim; `edge` is the width of all three."""
    outline = lambda inset: rounded(W, H, R, inset)  # noqa: E731
    e = edge
    moulding(outline, [(0.004, 0), (0.004, 0.03), *arch(0.006, e * 0.42, 0.03, 0.075)], gold())
    moulding(outline, [(e * 0.40, 0.035), (e * 0.76, 0.035)], enamel())
    moulding(outline, [*arch(e * 0.72, e, 0.03, 0.05), (e, 0)], gold())


def plaque(top, bottom, side, edge):
    """The plate the name stands on."""
    h, middle = top - bottom, (top + bottom) / 2
    outline = lambda inset: [(x, z + middle) for x, z in rounded(W - 2 * side, h, min(0.13, h * 0.3), inset)]  # noqa: E731
    moulding(outline, [(0, 0), *arch(0, edge, 0.10, 0.045)], gold())
    moulding(outline, [(edge * 0.9, 0.105), (edge * 1.2, 0.10)], enamel(), hoop=False)


def stud(x, z, r):
    plate(hexagon(r), 0.30, gold(), bevel=r * 0.28, at=(x, 0, z))
    plate(hexagon(r * 0.52), 0.33, mat("Garnet", 0xC4281A, 0.18, coat=1.0), bevel=r * 0.14, at=(x, 0, z))


def frame_small():
    studio()
    border(0.10)
    plaque(-H / 2 + 0.96, -H / 2 + 0.03, 0.03, 0.05)


def frame_large():
    studio()
    border(0.13)
    plaque(-H / 2 + 0.60, -H / 2 + 0.05, 0.05, 0.06)
    for side in (-1, 1):
        stud(side * (W / 2 - 0.115), H / 2 - 0.115, 0.085)
        stud(side * (W / 2 - 0.05), -H / 2 + 0.325, 0.075)


def back():
    """Every card looks like this from behind: a compass on a hexagon, in brass on enamel."""
    studio()
    border(0.13)
    outline = lambda inset: rounded(W, H, R, inset)  # noqa: E731
    moulding(outline, [(0.10, 0.03), (0.2, 0.03)], enamel(), hoop=False)
    light = mat("Light enamel", 0x0B6870, 0.5, coat=0.15, vary=0.16, scale=1.5)
    g = gold()
    # A net of small hexagons, like the board.
    step = 0.30
    for row in range(-7, 8):
        for column in range(-5, 6):
            x = (column + (row % 2) / 2) * step
            z = row * step * math.sqrt(3) / 2
            if abs(x) < W / 2 - 0.20 and abs(z) < H / 2 - 0.20:
                plate(hexagon(0.158), 0.075, light, bevel=0.02, at=(x, 0, z))
    for r0, y in ((0.80, 0.16), (0.665, 0.22)):
        plate(hexagon(r0), y, g, bevel=0.02)
        plate(hexagon(r0 - 0.05), y + 0.02, enamel(), bevel=0.008)
    for i in range(6):
        a = math.radians(60 * i)
        ball(0.030, g, at=(0.60 * math.cos(a), -0.12, 0.60 * math.sin(a)))
    # The rose of the compass: six long points and six short ones.
    needle(6, 0.40, 0.17, 0.085, 0.12, 60, mat("Silver", 0xE8E2D2, 0.3, metal=1.0, vary=0.05))
    needle(6, 0.60, 0.19, 0.11, 0.18, 90, g)
    plate(hexagon(0.115), 0.56, g, bevel=0.02)
    plate(hexagon(0.065), 0.60, mat("Garnet", 0xC4281A, 0.18, coat=1.0), bevel=0.015)
    for x in (-1, 1):
        for z in (-1, 1):
            stud(x * (W / 2 - 0.115), z * (H / 2 - 0.115), 0.085)
    for z in (-1, 1):
        plate(star_points(0.13, 0.46), 0.18, g, bevel=0.012, at=(0, 0, z * 1.10))
        for x in (-1, 1):
            plate([(-0.26, 0), (0.24, 0.022), (0.24, -0.022)] if x < 0 else [(0.26, 0), (-0.24, -0.022), (-0.24, 0.022)], 0.14, g, bevel=0.006, at=(x * 0.44, 0, z * 1.10))


def needle(n, long, short, base, height, turn, material):
    """A star whose points are ridged like a compass needle."""
    bm = bmesh.new()
    for i in range(n):
        a = math.radians(turn + 360 * i / n)
        u, w = Vector((math.cos(a), 0, math.sin(a))), Vector((-math.sin(a), 0, math.cos(a)))
        tip, mid = bm.verts.new(u * long + Vector((0, -0.13, 0))), bm.verts.new(Vector((0, -height - 0.06, 0)))
        for side in (-1, 1):
            foot = bm.verts.new(u * short * 0.85 + w * side * base + Vector((0, -0.13, 0)))
            bm.faces.new((tip, mid, foot) if side < 0 else (tip, foot, mid))
    return add("needle", bm, material, smooth=False)


SCENES = {"knight": knight, "road_building": road, "year_of_plenty": plenty, "monopoly": monopoly, "victory_point": point,
          "frame-small": frame_small, "frame-large": frame_large, "back": back}


def main() -> None:
    models, out, scale, samples, *names = sys.argv[sys.argv.index("--") + 1 :]
    for name in names or SCENES:
        reset()
        load_models(models)
        SCENES[name]()
        size = (round(512 * float(scale)), round(768 * float(scale)))
        render(str(Path(out) / f"{name}.png"), size, int(samples), clear=name.startswith(("frame", "back")))


main()
