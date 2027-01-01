"""The robber is put down on a tile (D-130): a stone figure set on packed ground, short and low.

python assets-src/sounds/thud.py   writes public/sounds/thud.mp3. Needs numpy, scipy and lameenc.
"""
from pathlib import Path
import numpy as np
import lameenc

HERE = Path(__file__).resolve().parent
SOURCE = (HERE / 'synth.py').read_text(encoding='utf-8')
exec(SOURCE.split('# --- the moments')[0])                                   # the instruments
exec('def finish(' + SOURCE.split('def finish(')[1].split('# Round 2')[0])   # room, loudness, soft limit
rng = np.random.default_rng(30)

# The low body, a duller knock above it that a phone's small speaker can play, and a little grit.
x, _, _ = finish(mix((0, 1, thud(88, .3, .075)), (0, .7, thud(178, .2, .045)), (0, .4, knock(150, .35, .2)),
                     (.004, .3, noise(.09, .02, 250, 1500))), -19, False)
enc = lameenc.Encoder(); enc.set_channels(1); enc.set_in_sample_rate(SR); enc.set_bit_rate(64); enc.set_quality(2); enc.silence()
data = bytes(enc.encode((x * 32767).astype('<i2').tobytes()) + enc.flush())
(HERE.parent.parent / 'public/sounds/thud.mp3').write_bytes(data)
print(f'{len(x) / SR:.2f} s, {len(data)} bytes, peak {abs(x).max():.2f}, rms {(x ** 2).mean() ** .5:.3f}')
