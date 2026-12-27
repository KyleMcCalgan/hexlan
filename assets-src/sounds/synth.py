"""How the game's sounds were made: from tones and noise, without samples or AI audio (D-077, D-078).

Writes every candidate the owner listened to into the folder given: python synth.py <folder>. The chosen ones are
the .wav files here; tools/make-sounds.py turns those into public/sounds. Needs numpy and scipy. The order of the
sounds matters, because they share one stream of random numbers.
"""
import sys, wave
from pathlib import Path
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve

SR = 32000
rng = np.random.default_rng(7)
def T(d): return np.arange(int(SR * d)) / SR
def hz(m): return 440 * 2 ** ((m - 69) / 12)
def band(x, lo, hi):
    return sosfilt(butter(2, [lo, min(hi, SR * .47)], 'band', fs=SR, output='sos'), x)
def mix(*parts):
    """parts: (start seconds, gain, signal)"""
    n = max(int(s * SR) + len(x) for s, _, x in parts); out = np.zeros(n)
    for s, g, x in parts: i = int(s * SR); out[i:i + len(x)] += g * x
    return out
def modes(f, table, d, attack=.0015):
    """Ringing body: table of (ratio, gain, decay seconds)."""
    t = T(d); x = np.zeros(len(t))
    for r, g, tau in table:
        if f * r < SR * .45: x += g * np.sin(2 * np.pi * f * r * t + rng.uniform(0, .6)) * np.exp(-t / tau)
    return x * np.minimum(1, t / attack)
def noise(d, tau, lo, hi):
    t = T(d); return band(rng.standard_normal(len(t)), lo, hi) * np.exp(-t / tau) * np.minimum(1, t / .0008)

# --- instruments -------------------------------------------------------------------------------
def marimba(m, d=.6):
    k = min(1, hz(m) and (523 / hz(m)) ** .5)
    return mix((0, 1, modes(hz(m), [(1, 1, .20 * k + .04), (3.93, .22, .05), (9.2, .07, .018)], d)), (0, .12, noise(.03, .005, 700, 4000)))
def kalimba(m, d=.8):
    return mix((0, 1, modes(hz(m), [(1, 1, .28), (2.01, .12, .16), (5.42, .16, .035), (8.9, .05, .015)], d)), (0, .08, noise(.02, .003, 1500, 6000)))
def bell(m, d=1.2):
    return modes(hz(m), [(1, 1, .42), (2, .45, .28), (3.01, .2, .16), (4.17, .12, .09), (6.3, .05, .04)], d, .002)
def flute(m, d=.3, bend=0):
    t = T(d); f = hz(m) * 2 ** (bend * np.exp(-t / .035) / 12) * (1 + .003 * np.sin(2 * np.pi * 5.2 * t) * np.minimum(1, t / .2))
    p = 2 * np.pi * np.cumsum(f) / SR
    env = np.minimum(1, t / .025) * np.minimum(1, (d - t) / min(.12, d * .5))
    return (np.sin(p) + .22 * np.sin(2 * p) + .07 * np.sin(3 * p) + .05 * band(rng.standard_normal(len(t)), 900, 3500)) * env
def drop(f0, f1, d=.12, tau=.035):
    """Water-drop pop: a short sine that slides."""
    t = T(d); f = f1 + (f0 - f1) * np.exp(-t / .018)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / tau) * np.minimum(1, t / .002)
def knock(f=240, bright=1.0, d=.25):
    """Wood on wood."""
    return mix((0, 1, modes(f, [(1, 1, .038), (1.72, .6, .028), (2.9, .4 * bright, .016), (4.6, .25 * bright, .009), (7.3, .14 * bright, .005)], d, .0006)),
               (0, .35 * bright, noise(.03, .004, 900, 6000)))
def thud(f=95, d=.3, tau=.07):
    t = T(d); return np.sin(2 * np.pi * np.cumsum(f * (1 + .7 * np.exp(-t / .012))) / SR) * np.exp(-t / tau) * np.minimum(1, t / .001)
def die(f, table=1.0):
    """One die corner hitting the table."""
    return mix((0, .8, modes(f, [(1, 1, .007), (1.43, .7, .005), (2.1, .4, .003)], .06, .0004)),
               (0, .5, noise(.03, .003, 1500, 9000)), (0, .55 * table, modes(rng.uniform(210, 330), [(1, 1, .022), (2.3, .5, .012)], .12, .0006)))
def swish(d, lo, hi, peak=.4):
    t = T(d); x = np.linspace(0, 1, len(t)); n = rng.standard_normal(len(t))
    env = np.where(x < peak, (x / peak) ** 2, ((1 - x) / (1 - peak)) ** 1.6)
    return (band(n, lo, hi) * (1 - x) + band(n, lo * 1.8, hi * 1.5) * x) * env
def bounces(n, start, first, shrink, f, table=1.0):
    out, t, g, gap = [], start, 1.0, first
    for _ in range(n):
        out.append((t, g * rng.uniform(.8, 1), die(f * rng.uniform(.88, 1.12), table)))
        t += gap * rng.uniform(.85, 1.15); gap *= shrink; g *= .8
    return out
def tune(inst, notes, step, **kw): return mix(*[(i * step, 1, inst(n, **kw)) for i, n in enumerate(notes)])
def room(x, wet=.10, size=.22):
    t = T(size); ir = band(rng.standard_normal(len(t)), 300, 5000) * np.exp(-t / (size / 5)); ir /= np.sqrt((ir ** 2).sum())
    w = fftconvolve(x, ir); y = w * wet; y[:len(x)] += x; return y

# --- the moments: key, name, when, loudness (dB, short-term), three versions ----------------------
C5, D5, E5, G5, A5, C6, D6, E6, G6, C7 = 72, 74, 76, 79, 81, 84, 86, 88, 91, 96
S = [
 ('turn', 'Your turn', 'It becomes your move', -17, [
   ('Marimba, two notes', lambda: tune(marimba, [G5, C6], .13)),
   ('Little bell', lambda: tune(bell, [G5, E6], .14, d=1.0)),
   ('Whistle', lambda: mix((0, 1, flute(G5, .16, -2)), (.15, 1, flute(C6, .36, -1))))]),
 ('dice', 'Dice roll', 'Somebody rolls', -17, [
   ('Two dice on a table', lambda: mix(*bounces(7, 0, .13, .72, 2300), *bounces(7, .045, .15, .70, 2750))),
   ('Shaken, then thrown', lambda: mix(*[(i * .062 + rng.uniform(0, .02), .4, die(rng.uniform(2000, 3000), .35)) for i in range(7)], *bounces(6, .58, .12, .70, 2300), *bounces(6, .64, .13, .68, 2700))),
   ('Toy wood blocks', lambda: mix(*[(t, g, knock(f, .8)) for t, g, f in [(0, 1, 620), (.10, .8, 760), (.19, .7, 560), (.265, .6, 700), (.33, .5, 600), (.385, .45, 740), (.52, .9, 470), (.60, .9, 590)]]))]),
 ('gain', 'Resources arrive', 'Cards fly to your hand', -19, [
   ('Thumb piano', lambda: tune(kalimba, [C6, E6, G6], .085, d=.5)),
   ('Bright pops', lambda: mix((0, 1, drop(500, 1050)), (.09, 1, drop(600, 1320)), (.18, 1, drop(750, 1570)))),
   ('Soft pops', lambda: mix((0, 1, drop(260, 520, .16, .045)), (.09, 1, drop(300, 660, .16, .045)), (.18, 1, drop(360, 780, .16, .045))))]),
 ('build', 'Build', 'A road, house or city lands', -16, [
   ('Wood on wood', lambda: mix((0, 1, knock(260)), (0, .7, thud(105)), (.085, .25, knock(330, .6)))),
   ('Tap and sparkle', lambda: mix((0, 1, knock(340)), (0, .5, thud(120)), (.07, .28, bell(C6, .7)), (.13, .22, bell(G6, .7)))),
   ('Soft thump', lambda: mix((0, 1, thud(165, .35, .07)), (0, .35, knock(230, .35))))]),
 ('card', 'Card played', 'A development card is shown', -20, [
   ('Card flick', lambda: mix((0, .5, swish(.13, 1200, 5000, .6)), (.115, .8, noise(.05, .007, 900, 7000)), (.115, .4, knock(420, .5, .1)))),
   ('Flick and shimmer', lambda: mix((0, .5, swish(.14, 1500, 6000, .6)), (.12, .5, bell(E6, .7)), (.17, .45, bell(A5 + 12, .7)), (.22, .4, bell(C7, .7)))),
   ('Slow slide', lambda: swish(.32, 500, 2400, .45))]),
 ('trade', 'Trade agreed', 'Both players swap cards', -18, [
   ('Marimba, there and back', lambda: tune(marimba, [E5, G5, E5, C6], .095, d=.5)),
   ('Coins', lambda: mix(*[(t, g, modes(f, [(1, 1, .09), (1.51, .6, .07), (2.42, .4, .04)], .4, .0006)) for t, g, f in [(0, .8, 2350), (.055, .6, 2790), (.15, 1, 2510), (.215, .5, 3130)]])),
   ('Two friendly notes', lambda: mix((0, .8, flute(E5, .16)), (.13, .8, flute(G5, .30)), (.13, .4, flute(C5, .30))))]),
 ('seven', 'A 7 is rolled', 'The robber wakes up', -17, [
   ('Low drum and wood', lambda: mix((0, 1, thud(80, .5, .14)), (.24, .9, thud(66, .7, .19)), (0, .25, knock(180, .3)), (.24, .45, marimba(51, .7)), (.24, .35, marimba(57, .7)))),
   ('Warning bells', lambda: mix((0, .8, bell(75, .9)), (0, .6, bell(69, .9)), (.2, .8, bell(72, 1.1)), (.2, .6, bell(66, 1.1)))),
   ('Sneaky tiptoe', lambda: mix(*[(i * .15, 1, marimba(n, .35)) for i, n in enumerate([60, 63, 62, 59, 54])]))]),
 ('stop', 'Not allowed', 'You tap something you cannot do', -20, [
   ('Dull double knock', lambda: mix((0, 1, knock(170, .3)), (.10, .8, knock(145, .3)))),
   ('Two notes down', lambda: tune(kalimba, [64, 60], .1, d=.35)),
   ('Rubber bonk', lambda: drop(330, 150, .22, .06))]),
 ('award', 'Award won', 'Longest Road or Largest Army', -17, [
   ('Marimba run', lambda: tune(marimba, [C5, E5, G5, C6, E6], .08, d=.6)),
   ('Bell run', lambda: mix(*[(i * .09, .8, bell(n, 1.0)) for i, n in enumerate([G5, C6, E6, G6])])),
   ('Pipe call', lambda: mix((0, .8, flute(G5, .13)), (.12, .8, flute(G5, .10)), (.22, .9, flute(D6, .42, -1)), (.22, .4, flute(79 - 5, .42))))]),
 ('win', 'Winner', 'Somebody reaches the points', -16, [
   ('Island band', lambda: mix(*[(t, .9, marimba(n, .9)) for t, n in [(0, 67), (.13, 72), (.26, 76), (.39, 79), (.65, 76), (.78, 84), (.78, 79), (.78, 72), (1.17, 88), (1.17, 84), (1.17, 79), (1.17, 60)]], *[(t, .5, thud(95, .3, .08)) for t in (0, .39, .78, 1.17)], *[(1.17 + i * .06, .35 * .85 ** i, marimba(96 if i % 2 else 91, .5)) for i in range(8)])),
   ('Bell fanfare', lambda: mix(*[(t, .7, bell(n, 1.5)) for t, n in [(0, 72), (.12, 76), (.24, 79), (.36, 84), (.66, 81), (.66, 77), (.96, 84), (.96, 79), (.96, 76), (1.08, 88), (1.20, 91), (1.32, 96)]])),
   ('Pipes and drum', lambda: mix(*[(t, .7, flute(n, d)) for t, n, d in [(0, 72, .15), (.15, 72, .12), (.27, 72, .12), (.40, 79, .38), (.80, 77, .15), (.95, 79, .15), (1.10, 84, .75), (1.10, 76, .75), (1.10, 72, .75)]], *[(t, .8, thud(88, .4, .1)) for t in (0, .40, .80, 1.10)]))]),
 ('tap', 'Button tap', 'Any button', -26, [
   ('Wood tick', lambda: knock(900, .7, .08)),
   ('Glassy tick', lambda: modes(1900, [(1, 1, .014), (2.3, .4, .007)], .08, .001)),
   ('Soft bubble', lambda: drop(380, 620, .08, .018))]),
]

def finish(x, db, dry):
    x = room(x, .05 if dry else .12)
    x = sosfilt(butter(2, 45, 'high', fs=SR, output='sos'), x)
    ear = sosfilt(butter(1, 350, 'high', fs=SR, output='sos'), x)      # small phone speakers: judge loudness without the lows
    w = int(.05 * SR); e = np.sqrt(np.convolve(ear ** 2, np.ones(w) / w).max())
    x = x * 10 ** (db / 20) / e
    peak = np.abs(x).max()
    if peak > .5: x = np.where(np.abs(x) > .5, np.sign(x) * (.5 + .4 * np.tanh((np.abs(x) - .5) / .4)), x)   # soft limit under 0.9
    last = np.nonzero(np.abs(x) > .0025)[0][-1]; x = x[:last + 1]
    f = min(len(x) // 3, int(.03 * SR)); x[-f:] *= np.linspace(1, 0, f) ** 2
    return x, e, peak

# Round 2 comes after round 1 so that the random numbers, and so the approved sounds, stay the same.
S2 = [
 ('dice', 'Dice roll', 'Somebody rolls', -17, [
   ('Two quick knocks', lambda: mix((0, 1, knock(520, .7, .12)), (.085, .8, knock(610, .7, .12)))),
   ('Short tumble', lambda: mix(*[(t, g, knock(f, .7, .1)) for t, g, f in [(0, 1, 560), (.075, .65, 680), (.135, .45, 600), (.18, .3, 720)]])),
   ('Drop and settle', lambda: mix((0, 1, knock(430, .6, .14)), (0, .3, thud(170, .2, .04)), (.12, .55, knock(560, .6, .12)), (.19, .3, knock(560, .5, .1))))]),
 ('award', 'Award won', 'Longest Road or Largest Army', -17, [
   ('Same run, slightly lower', lambda: tune(marimba, [n - 3 for n in (C5, E5, G5, C6, E6)], .08, d=.6)),
   ('Same run, lower still', lambda: tune(marimba, [n - 5 for n in (C5, E5, G5, C6, E6)], .08, d=.7)),
   ('Low run with a chord', lambda: mix(*[(i * .085, .9, marimba(n, .7)) for i, n in enumerate([67, 72, 76])], *[(.27, g, marimba(n, .9)) for g, n in [(.8, 79), (.6, 76), (.6, 72), (.5, 60)]]))]),
]

# Round 3 (D-078): lower dice, a deeper trade and three new moments.
S3 = [
 ('dice', 'Dice roll', 'Somebody rolls', -17, [
   ('Same tumble, much lower', lambda: mix(*[(t, g, knock(f, .45, .14)) for t, g, f in [(0, 1, 300), (.075, .65, 365), (.135, .45, 320), (.18, .3, 385)]])),
   ('Same tumble, a bit lower', lambda: mix(*[(t, g, knock(f, .5, .12)) for t, g, f in [(0, 1, 400), (.075, .65, 485), (.135, .45, 430), (.18, .3, 515)]])),
   ('Heavy wooden dice', lambda: mix((0, 1, knock(250, .35, .18)), (0, .5, thud(140, .25, .05)), (.095, .7, knock(300, .35, .16)), (.17, .4, knock(265, .3, .16))))]),
 ('trade', 'Trade agreed', 'Both players swap cards', -17, [
   ('Low handshake, two chords', lambda: mix(*[(t, g, kalimba(n, .8)) for t, g, n in [(0, .9, 53), (0, .7, 60), (.17, 1, 58), (.17, .75, 62), (.17, .6, 65)]], (0, .5, thud(110, .3, .06)), (.17, .5, thud(130, .3, .06)))),
   ('Deep wooden bars', lambda: mix((0, 1, marimba(55, .7)), (.14, 1, marimba(62, .9)), (.14, .7, marimba(50, .9)))),
   ('Hollow logs', lambda: mix((0, 1, drop(150, 205, .3, .08)), (.13, 1, drop(210, 290, .35, .10)), (0, .3, knock(200, .3)), (.13, .3, knock(270, .3))))]),
 ('discard', 'You lose cards', 'You have thrown away cards after a 7', -18, [
   ('Falling pops', lambda: mix((0, 1, drop(620, 400, .16, .045)), (.09, 1, drop(500, 300, .16, .045)), (.18, 1, drop(400, 200, .22, .06)))),
   ('Swept off the table', lambda: mix((0, .8, swish(.3, 400, 1900, .35)), (.27, .9, thud(150, .3, .06)), (.27, .3, knock(210, .3)))),
   ('Two sad notes', lambda: mix((0, 1, kalimba(58, .4)), (.16, 1, kalimba(53, .7))))]),
 ('robber', 'Robber on your tile', 'He lands next to one of your houses', -16, [
   ('Heavy step and a dark chord', lambda: mix((0, 1, thud(85, .5, .12)), (0, .5, knock(150, .4)), (.07, .8, marimba(52, .9)), (.07, .7, marimba(58, .9)))),
   ('Three creeping steps', lambda: mix((0, .5, marimba(56, .4)), (.13, .65, marimba(55, .4)), (.26, 1, marimba(50, .8)), (.26, .7, thud(90, .4, .1)))),
   ('Low growl', lambda: mix((0, .8, flute(57, .5, 3)), (0, .6, flute(51, .5, 3)), (0, .7, thud(90, .4, .1))))]),
 ('offer', 'You get a trade offer', 'Somebody offers you a trade', -18, [
   ('Soft whistle, going up', lambda: mix((0, .8, flute(67, .14)), (.14, .9, flute(72, .28)))),
   ('Knock at the door', lambda: mix((0, .9, knock(330, .5)), (.11, .7, knock(330, .5)), (.27, 1, knock(390, .5)))),
   ('Low doorbell', lambda: mix((0, .8, bell(64, .9)), (.18, .8, bell(69, 1.0))))]),
]
out = Path(sys.argv[1])
done = 0
for key, name, when, db, versions in S + S2 + S3:
    for letter, (label, make) in zip('ghi' if done >= len(S + S2) else 'def' if done >= len(S) else 'abc', versions):
        x, _, _ = finish(make(), db, key in ('tap', 'dice', 'stop', 'card'))
        with wave.open(str(out / f'{key}-{letter}.wav'), 'wb') as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
            w.writeframes((x * 32767).astype('<i2').tobytes())
    done += 1

# Round 4 (PF-03): the tick of the last seconds, chosen by comparing spectrum and loudness with the button tap. It comes
# after everything else, so that the random numbers of the older sounds stay the same. Written as tick-<name>.wav.
TICKS = [
 ('wood', lambda: knock(1150, .45, .07)),
 ('drop', lambda: drop(640, 1050, .08, .016)),
 ('marimba', lambda: modes(hz(G5), [(1, 1, .020), (3.93, .18, .007)], .09, .002)),
]
for name, make in TICKS:
    x, _, _ = finish(make(), -31, True)
    with wave.open(str(out / f'tick-{name}.wav'), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((x * 32767).astype('<i2').tobytes())

# Round 5 (D-111): the badges. Last again, for the random numbers. Short on purpose: all sounds together stay under
# 100 KB. The six lanterns are one sound played faster each time, and the road is one plank played fifteen times.
def cut(x, d, fade=.12):
    x = x[:int(d * SR)].copy(); n = int(fade * SR); x[-n:] *= np.linspace(1, 0, n) ** 1.5; return x
BADGES = [
 ('badge', -19, .36, lambda: mix((0, .8, knock(300, .5)), (.05, .7, kalimba(C6, .5)), (.13, .8, kalimba(G6, .5)))),
 ('badge-road', -24, .12, lambda: mix((0, 1, knock(330, .7, .14)), (0, .4, thud(130, .14, .03)))),
 ('badge-rise', -20, .42, lambda: mix((0, .5, swish(.4, 500, 2600, .7)), *[(i * .06, .5 + i * .08, marimba(n, .4)) for i, n in enumerate([60, 64, 67, 72])])),
 ('badge-lantern', -20, .38, lambda: mix((0, 1, bell(79, .8)), (0, .35, kalimba(67, .5)))),
 ('badge-done', -17, .52, lambda: mix(*[(i * .012, g, bell(n, 1.2)) for i, (n, g) in enumerate([(60, .8), (67, .7), (72, .8), (76, .7), (79, .7), (84, .8)])], (0, .5, thud(100, .3, .07)))),
]
for name, db, length, make in BADGES:
    x, _, _ = finish(make(), db, False)
    x = cut(x, length, length * .45)
    with wave.open(str(out / f'{name}.wav'), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((x * 32767).astype('<i2').tobytes())
