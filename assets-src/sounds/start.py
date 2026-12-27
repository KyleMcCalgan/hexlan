"""The sound at the start of a game (D-119): six tiles put down one after the other, then the island is there.

python assets-src/sounds/start.py   writes public/sounds/start.mp3. Needs numpy, scipy and lameenc. The owner chose it
by ear from four; the other three are in prototypes/pause-menu/sounds.py.
"""
from pathlib import Path
import numpy as np
import lameenc

HERE = Path(__file__).resolve().parent
SOURCE = (HERE / 'synth.py').read_text(encoding='utf-8')
exec(SOURCE.split('# --- the moments')[0])                                   # the instruments
exec('def finish(' + SOURCE.split('def finish(')[1].split('# Round 2')[0])   # room, loudness, soft limit
rng = np.random.default_rng(26)

x, _, _ = finish(mix(*[(i * .085, .55 + i * .07, knock(f, .5, .14)) for i, f in enumerate([300, 340, 320, 380, 360, 430])],
                     (.60, .6, thud(105, .3, .07)), *[(.60 + i * .012, g, marimba(n, 1.0)) for i, (n, g) in enumerate([(60, .7), (67, .7), (72, .8), (76, .7)])]), -17, False)
enc = lameenc.Encoder(); enc.set_channels(1); enc.set_in_sample_rate(SR); enc.set_bit_rate(48); enc.set_quality(2); enc.silence()
data = bytes(enc.encode((x * 32767).astype('<i2').tobytes()) + enc.flush())
(HERE.parent.parent / 'public/sounds/start.mp3').write_bytes(data)
print(f'{len(x) / SR:.2f} s, {len(data)} bytes')
