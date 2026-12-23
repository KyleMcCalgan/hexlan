"""Writes public/sounds/*.mp3 from assets-src/sounds/*.wav (D-077).

Only the .wav files directly in that folder ship: the ones in candidates/ are spares to swap in.

Needs Python 3 with lameenc (pip install lameenc), only when a sound changes; never for a build or in CI.
"""

import wave
from pathlib import Path

import lameenc

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "sounds"
OUT.mkdir(exist_ok=True)

total = 0
for source in sorted((ROOT / "assets-src" / "sounds").glob("*.wav")):
    with wave.open(str(source)) as w:
        rate, pcm = w.getframerate(), w.readframes(w.getnframes())
    encoder = lameenc.Encoder()
    encoder.set_channels(1)
    encoder.set_in_sample_rate(rate)
    encoder.set_bit_rate(64)
    encoder.set_quality(2)
    encoder.silence()
    data = bytes(encoder.encode(pcm) + encoder.flush())
    (OUT / f"{source.stem}.mp3").write_bytes(data)
    total += len(data)
    print(f"wrote public/sounds/{source.stem}.mp3 ({len(data)} bytes)")
print(f"{total} bytes in all")
