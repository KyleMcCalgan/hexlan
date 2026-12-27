"""The sounds of the emotes (D-117), from tones and noise with the instruments of the game's own sounds (synth.py).

python assets-src/sounds/emotes.py   writes public/sounds/emote-*.mp3, always the same bytes. Needs numpy, scipy and
lameenc, only when a sound changes. The times fit the movements in src/ui/theme/emotes.css. tools/make-sounds.py does
not touch these files: it makes the other sounds. ROUND1 stays although only two of it are used: every sound draws its
noise from the same generator, so leaving one out would change those after it.
"""
from pathlib import Path
import numpy as np
import lameenc

HERE = Path(__file__).resolve().parent
SOURCE = (HERE / 'synth.py').read_text(encoding='utf-8')
exec(SOURCE.split('# --- the moments')[0])                                   # the instruments
exec('def finish(' + SOURCE.split('def finish(')[1].split('# Round 2')[0])   # room, loudness, soft limit
rng = np.random.default_rng(21)

def slide(points, d, harmonics=((1, 1),), attack=.012, release=.05):
    """A tone through (seconds, Hz) points."""
    t = T(d); f = np.interp(t, [p[0] for p in points], [p[1] for p in points]); ph = 2 * np.pi * np.cumsum(f) / SR
    env = np.minimum(1, t / attack) * np.minimum(1, (d - t) / release)
    return sum(g * np.sin(h * ph) for h, g in harmonics) * env

def crunch(f=1.0):
    grains = [(rng.uniform(0, .085), rng.uniform(.4, 1), noise(.03, rng.uniform(.002, .006), 700 * f, 5200 * f)) for _ in range(11)]
    return mix(*grains, (0, .5, knock(260 * f, .4, .09)))

def bleat():
    """The goat: a buzzy voice through two formants, trembling and falling."""
    d = .36; t = T(d); f = np.interp(t, [0, .06, .36], [290, 335, 250]) * (1 + .035 * np.sin(2 * np.pi * 15 * t))
    ph = 2 * np.pi * np.cumsum(f) / SR; raw = sum(np.sin(h * ph) / h ** .8 for h in range(1, 16))
    voice = band(raw, 480, 900) + .8 * band(raw, 1500, 2300) + .25 * raw
    return voice * (.62 + .38 * np.sin(2 * np.pi * 15 * t)) * np.minimum(1, t / .02) * np.minimum(1, (d - t) / .09)

def steam():
    d = .55; t = T(d); f = np.interp(t, [0, .3, .55], [980, 1750, 1980]) * (1 + .008 * np.sin(2 * np.pi * 24 * t))
    ph = 2 * np.pi * np.cumsum(f) / SR; env = np.minimum(1, t / .16) * np.minimum(1, (d - t) / .015)
    return (np.sin(ph) + .3 * np.sin(2 * ph) + .55 * band(rng.standard_normal(len(t)), 2200, 7000)) * env

def rumble():
    d = .55; t = T(d); n = band(rng.standard_normal(len(t)), 90, 420)
    return n * (.6 + .4 * np.sin(2 * np.pi * 9 * t + 1)) * np.minimum(1, t / .05) * np.exp(-t / .2)

lid = lambda f: modes(f, [(1, 1, .022), (1.62, .7, .016), (2.7, .45, .01)], .09, .0006)
clap = lambda f: mix((0, 1, knock(f, .9, .12)), (0, .5, noise(.03, .006, 1200, 6500)), (.012, .5, knock(f * 1.22, .8, .1)))

# Round 1. The owner liked the goat and the kettle: they stay as they are. The others only keep their places,
# because all share one stream of random numbers.
KEEP = {'goat', 'kettle'}
ROUND1 = [
 # name, loudness, make
 ('cloud', -19, lambda: mix((0, 1.5, rumble()), (.62, .8, drop(980, 640, .13, .035)), (.80, .75, drop(820, 520, .13, .035)), (.98, .8, drop(640, 380, .18, .05)))),
 ('gull', -19, lambda: mix((0, .8, marimba(63, .35)), (.26, .8, marimba(66, .35)), (.62, .5, noise(.03, .006, 700, 3500)), (.64, 1, slide([(0, 520), (.09, 190), (.16, 320)], .17, ((1, 1), (2, .25)))))),
 ('goat', -19, lambda: mix((0, 1.1, crunch()), (.22, 1, crunch(.92)), (.44, 1.1, crunch(1.06)), (.80, .5, bleat()))),
 ('kettle', -20, lambda: mix(*[(t, g, lid(f)) for t, g, f in zip([0, .15, .28, .39, .48, .56, .63, .69, .75, .81], np.linspace(.45, .9, 10), [1500, 1720, 1500, 1800, 1560, 1760, 1500, 1820, 1580, 1740])], (.72, .5, steam()))),
 ('crab', -18, lambda: mix((0, 1, clap(560)), (.22, 1, clap(620)), (.44, 1, clap(700)), (.62, .55, kalimba(84, .45)), (.62, .5, kalimba(91, .45)))),
 ('fish', -19, lambda: mix((0, .8, slide([(0, 190), (.32, 620)], .34, ((1, 1), (2, .3), (3, .12)), .02, .02)), (.35, 1, noise(.05, .008, 500, 5000)), (.35, .9, thud(190, .12, .03)), (.86, .4, slide([(0, 1500), (.09, 1750), (.30, 900)], .32, ((1, 1), (2, .35)), .02, .1)))),
 ('tortoise', -19, lambda: mix((0, .9, kalimba(72, .4)), (.22, .9, kalimba(67, .45)), (.70, .5, flute(72, .10, -2)), (.80, .75, flute(76, .30, -1)))),
 ('badge', -18, lambda: mix((0, 1, knock(360, .6, .12)), (.07, .6, marimba(72, .3)), (.15, .6, marimba(79, .3)), (.25, .7, bell(84, .6)), (.25, .55, bell(88, .6)))),
]

# Round 2: things that really happen, and small voices like the goat's, instead of notes.
def both(raw, vowel): return sum(g * band(raw, f * .82, f * 1.2) for f, g in vowel)
AH, OH, EE, ER = ((750, 1), (1200, .8), (2600, .25)), ((480, 1), (860, .6), (2400, .1)), ((330, 1), (2200, .7), (2900, .35)), ((500, 1), (1400, .7), (2300, .2))
def voice(points, d, start, end, rough=.03, shake=0.0, release=.07):
    """A small creature: a buzzy tone through (seconds, Hz) points, sliding from one vowel to another."""
    t = T(d); f = np.interp(t, [q[0] for q in points], [q[1] for q in points]) * (1 + rough * np.sin(2 * np.pi * 17 * t))
    ph = 2 * np.pi * np.cumsum(f) / SR; raw = sum(np.sin(h * ph) / h ** .8 for h in range(1, 20)); x = t / d
    return (both(raw, start) * (1 - x) + both(raw, end) * x + .15 * raw) * (1 - shake + shake * np.sin(2 * np.pi * 17 * t)) * np.minimum(1, t / .02) * np.minimum(1, (d - t) / release)
def crack():
    n = int(.4 * SR); t = T(.4); x = band(rng.standard_normal(n), 160, 3800) * np.exp(-t / .045)
    for s in (.05, .09, .15): i = int(s * SR); x[i:] += rng.uniform(.3, .6) * band(rng.standard_normal(n - i), 140, 1500) * np.exp(-t[:n - i] / .07)
    return x
def splash(f): return mix((0, .8, drop(f * .55, f, .1, .03)), (0, .25, noise(.05, .008, 1500, 7000)))
def creak(d, lo, hi):
    """A dry hinge: clicks that come faster and faster."""
    parts, t, i = [], 0.0, 0
    while t < d:
        x = t / d; f = lo + (hi - lo) * x
        parts.append((t, .4 + .6 * x, modes(f * rng.uniform(.97, 1.03), [(1, 1, .007), (2.3, .6, .005), (3.9, .4, .003)], .04, .0005))); t += .021 - .010 * x
    return mix(*parts)
def coin(f): return modes(f, [(1, 1, .07), (1.51, .7, .055), (2.42, .5, .035), (3.3, .3, .02)], .3, .0006)
def clack(f): return mix((0, 1, modes(f, [(1, 1, .014), (1.47, .8, .010), (2.2, .6, .007), (3.4, .4, .004)], .09, .0004)), (0, .5, noise(.025, .004, 1800, 9000)))
def hollow(f, g=1.0): return mix((0, g, modes(f, [(1, 1, .045), (1.9, .55, .022), (3.1, .25, .010)], .22, .0006)), (0, .3 * g, noise(.02, .003, 900, 5000)))
def claps(d, n): return mix(*[(rng.uniform(0, d), rng.uniform(.25, .7), noise(.04, .006, rng.uniform(700, 1100), rng.uniform(2600, 4200))) for _ in range(n)])

ROUND2 = [
 # A sulky grumble, a small crack of thunder, then it rains on itself.
 ('cloud', -18, lambda: mix((0, .55, voice([(0, 150), (.2, 190), (.4, 165)], .40, OH, ER, .05, .15)), (.46, 1.5, crack()),
   *[(t, g, splash(f)) for t, g, f in [(.80, .5, 1150), (.89, .4, 1500), (.96, .5, 980), (1.05, .4, 1320), (1.13, .5, 900)]])),
 # The lid creaks open, snaps shut on the card, and the coins inside jump.
 ('chest', -18, lambda: mix((.02, .55, creak(.62, 520, 980)), (.84, 1.1, knock(210, .9, .2)), (.84, .9, thud(120, .25, .05)), (.85, .5, clack(1250)),
   *[(t, g, coin(f)) for t, g, f in [(.93, .32, 2350), (.99, .26, 2960), (1.05, .22, 2620), (1.12, .16, 3140)]])),
 # Claws like castanets: clack, clack, clack-clack-clack, and the table joins in.
 ('crab', -18, lambda: mix(*[(t, g, clack(f)) for t, g, f in [(.02, .9, 1050), (.26, .9, 1180), (.50, .8, 1050), (.62, .85, 1180), (.74, 1, 1320)]], *[(t, .35, noise(.05, .008, 700, 2600)) for t in (.02, .26, .50, .62, .74)],
   (.80, .42, claps(.36, 26)), (.78, .5, voice([(0, 330), (.12, 520), (.30, 430)], .32, OH, EE, .02)))),
 # Pok! The top flies off with a yelp, comes down again and rattles into place.
 ('coconut', -18, lambda: mix((0, .5, hollow(430)), (.10, .5, hollow(430)), (.28, 1.2, hollow(760)), (.28, .8, drop(420, 1250, .12, .035)), (.33, .8, voice([(0, 300), (.10, 430), (.34, 690)], .38, AH, AH, .02, 0, .05)),
   *[(t, g, hollow(f)) for t, g, f in [(1.02, 1, 470), (1.09, .6, 540), (1.14, .45, 500), (1.18, .3, 560)]])),
 # Bonk into the shell, then a very small "sor-ry" and a flower.
 ('tortoise', -18, lambda: mix((0, 1, hollow(300)), (0, .6, thud(150, .2, .04)), (.09, .35, hollow(340)), (.54, .8, voice([(0, 400), (.08, 460), (.22, 390)], .22, OH, ER, .015, 0, .05)), (.78, .75, voice([(0, 380), (.10, 350), (.30, 285)], .30, ER, EE, .03, 0, .12)),
   (1.08, .7, drop(380, 980, .12, .035)))),
 # A tile slapped on the table, and its shine.
 ('badge', -18, lambda: mix((0, .3, swish(.13, 700, 3200, .8)), (.13, 1.1, knock(250, .8, .2)), (.13, .9, thud(125, .25, .05)), (.20, .5, hollow(620)), *[(.24 + i * .045, .24 - i * .03, coin(f)) for i, f in enumerate([2100, 2650, 3150, 4200])])),
]
out = HERE.parent.parent / 'public/sounds'; total = 0
for name, db, make in ROUND1 + ROUND2:
    x, _, _ = finish(make(), db, False)
    if (name, db, make) in ROUND1 and name not in KEEP: continue
    tail = int(.06 * SR); x = x[:int((1.25 if name in KEEP else 1.3) * SR)]; x[-tail:] *= np.linspace(1, 0, tail)
    enc = lameenc.Encoder(); enc.set_channels(1); enc.set_in_sample_rate(SR); enc.set_bit_rate(48); enc.set_quality(2); enc.silence()
    data = bytes(enc.encode((x * 32767).astype('<i2').tobytes()) + enc.flush())
    (out / f'emote-{name}.mp3').write_bytes(data); total += len(data)
    print(f'{name}: {len(x) / SR:.2f} s, {len(data)} bytes, peak {np.abs(x).max():.2f}')
print(total, 'bytes in all')
