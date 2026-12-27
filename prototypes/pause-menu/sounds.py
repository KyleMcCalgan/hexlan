"""Candidates for the sound at the start of a game, made with the instruments of the game's own sounds.

python prototypes/pause-menu/sounds.py   writes sounds/*.mp3 beside this file. Needs numpy, scipy and lameenc.
A mockup: nothing in the game uses these files.
"""
from pathlib import Path
import numpy as np
import lameenc

HERE = Path(__file__).resolve().parent
SOURCE = (HERE.parent.parent / 'assets-src/sounds/synth.py').read_text(encoding='utf-8')
exec(SOURCE.split('# --- the moments')[0])                                   # the instruments
exec('def finish(' + SOURCE.split('def finish(')[1].split('# Round 2')[0])   # room, loudness, soft limit
rng = np.random.default_rng(26)

def shell(points, d):
    """A blown sea shell: a soft horn that slides up into its note."""
    t = T(d); f = np.interp(t, [p[0] for p in points], [p[1] for p in points]) * (1 + .004 * np.sin(2 * np.pi * 5 * t))
    ph = 2 * np.pi * np.cumsum(f) / SR; env = np.minimum(1, t / .09) * np.minimum(1, (d - t) / .3)
    return (sum(g * np.sin(h * ph) for h, g in ((1, 1), (2, .55), (3, .3), (4, .12))) + .1 * band(rng.standard_normal(len(t)), 300, 1800)) * env

SOUNDS = [
 # Six tiles put down one after the other, then the island is there.
 ('tiles', -17, lambda: mix(*[(i * .085, .55 + i * .07, knock(f, .5, .14)) for i, f in enumerate([300, 340, 320, 380, 360, 430])],
                            (.60, .6, thud(105, .3, .07)), *[(.60 + i * .012, g, marimba(n, 1.0)) for i, (n, g) in enumerate([(60, .7), (67, .7), (72, .8), (76, .7)])])),
 # Two drum beats and a call upwards.
 ('drum', -16, lambda: mix((0, 1, thud(88, .4, .1)), (.17, .8, thud(98, .4, .09)), *[(t, .85, marimba(n, .8)) for t, n in [(.34, 67), (.46, 72), (.58, 79)]],
                           (.58, .8, thud(88, .4, .1)), (.58, .5, marimba(72, .9)), (.58, .5, marimba(64, .9)))),
 # A shell blown on the beach, with a wave running out under it.
 ('shell', -18, lambda: mix((0, .8, shell([(0, 185), (.16, 220), (.55, 220), (.64, 330), (1.3, 330)], 1.3)), (.1, .35, swish(1.2, 350, 2200, .45)))),
 # A ship's bell, struck twice, over a wave.
 ('bell', -18, lambda: mix((0, .8, bell(76, 1.1)), (0, .35, bell(83, .8)), (.24, 1, bell(76, 1.2)), (.24, .4, bell(83, .9)), (0, .3, swish(1.1, 350, 2400, .4)))),
]
for name, db, make in SOUNDS:
    x, _, _ = finish(make(), db, False)
    e = lameenc.Encoder(); e.set_channels(1); e.set_in_sample_rate(SR); e.set_bit_rate(48); e.set_quality(2); e.silence()
    data = bytes(e.encode((x * 32767).astype('<i2').tobytes()) + e.flush())
    (HERE / 'sounds').mkdir(exist_ok=True); (HERE / 'sounds' / f'{name}.mp3').write_bytes(data)
    print(name, f'{len(x) / SR:.2f} s', len(data), 'bytes', 'peak', round(float(np.abs(x).max()), 2))
