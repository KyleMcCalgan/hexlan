"""Reproducible measurements behind numbers quoted in the docs (see docs/00-review/evidence-log.md, E-20).

Run:  pip install segno && python3 -I measure_payloads.py

What it measures
  1. QR version/module count needed for N bytes (binary mode) at ECC L/M/Q.
  2. Size of a representative Chrome-style datachannel-only SDP offer (raw / deflated).
  3. Size of the proposed compact signalling payload (see docs/04-networking/qr-payload-codec.md).
  4. Topology counts of a radius-2 hex board (hexes, vertices, edges, coast).
  5. Acceptance rate of random number-token placement under adjacency rules.
  6. Component arithmetic used in docs/03-game-engine/rules-reference.md.

The SDP is a hand-built representative sample, NOT a capture from a real browser.
Re-measure with real captures during Phase 2 (docs/04-networking/poc-plan.md).
"""
import math
import random
import zlib

import segno

random.seed(7)


def qr_version(n_bytes: int, ecc: str):
    try:
        q = segno.make(bytes(n_bytes), error=ecc, mode="byte", boost_error=False)
        return q.version, 4 * q.version + 17
    except Exception:
        return None


print("=== 1. QR capacity (binary mode, minimum version for N bytes) ===")
for n in [60, 91, 120, 200, 300, 400, 600, 800, 1000, 1500, 2000, 2900]:
    cells = []
    for ecc in "LMQ":
        r = qr_version(n, ecc)
        cells.append("n/a" if r is None else f"v{r[0]} ({r[1]}x{r[1]})")
    print(f"{n:>5} B | L: {cells[0]:<14} M: {cells[1]:<14} Q: {cells[2]}")


def rnd(n):
    alphabet = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789+/"
    return "".join(random.choice(alphabet) for _ in range(n))


print("\n=== 2. Representative datachannel-only offer SDP (2 host candidates) ===")
fingerprint = ":".join(f"{random.randrange(256):02X}" for _ in range(32))
sdp = "\r\n".join(
    [
        "v=0",
        "o=- 4611731400430051336 2 IN IP4 127.0.0.1",
        "s=-",
        "t=0 0",
        "a=group:BUNDLE 0",
        "a=extmap-allow-mixed",
        "a=msid-semantic: WMS",
        "m=application 54321 UDP/DTLS/SCTP webrtc-datachannel",
        "c=IN IP4 192.168.43.1",
        "a=candidate:1467250027 1 udp 2122260223 192.168.43.1 54321 typ host generation 0 network-id 1 network-cost 10",
        "a=candidate:3871201093 1 udp 2122194687 10.45.0.7 51224 typ host generation 0 network-id 2 network-cost 10",
        "a=ice-ufrag:" + rnd(4),
        "a=ice-pwd:" + rnd(24),
        "a=ice-options:trickle",
        "a=fingerprint:sha-256 " + fingerprint,
        "a=setup:actpass",
        "a=mid:0",
        "a=sctp-port:5000",
        "a=max-message-size:262144",
        "",
    ]
).encode()
deflater = zlib.compressobj(9, zlib.DEFLATED, -15)
deflated = deflater.compress(sdp) + deflater.flush()
print(f"raw SDP: {len(sdp)} B | raw-deflate: {len(deflated)} B")
for label, n in [("raw", len(sdp)), ("deflated", len(deflated))]:
    v, m = qr_version(n, "M")
    print(f"  QR (ECC M) for {label}: version {v} ({m} modules per side)")

print("\n=== 3. Proposed compact payload (bytes) ===")
fields = {
    "magic+version+flags": 3,
    "session id": 4,
    "seat hint": 1,
    "ice-ufrag (len+4)": 5,
    "ice-pwd (len+24)": 25,
    "dtls sha-256": 32,
    "candidate count": 1,
    "3 x IPv4 candidate (flags+ip+port)": 21,
    "crc16": 2,
}
total = sum(fields.values())
print(fields, "TOTAL", total)
for ecc in "LM":
    v, m = qr_version(total, ecc)
    print(f"  ECC {ecc}: version {v} ({m} modules)")

print("\n=== 4. Radius-2 hex board topology ===")
dirs = [(1, 0), (1, -1), (0, -1), (-1, 0), (-1, 1), (0, 1)]
hexes = [(q, r) for q in range(-2, 3) for r in range(-2, 3) if abs(q + r) <= 2]


def corners(q, r):
    cx, cy = math.sqrt(3) * (q + r / 2), 1.5 * r
    return [
        (round(cx + math.cos(math.radians(60 * i - 30)), 4), round(cy + math.sin(math.radians(60 * i - 30)), 4))
        for i in range(6)
    ]


vertices, edges = {}, {}
for h in hexes:
    c = corners(*h)
    for p in c:
        vertices.setdefault(p, set()).add(h)
    for i in range(6):
        edges.setdefault(frozenset((c[i], c[(i + 1) % 6])), set()).add(h)
coast_edges = [e for e, hs in edges.items() if len(hs) == 1]
coast_vertices = [p for p, hs in vertices.items() if len(hs) < 3]
print(f"hexes={len(hexes)} vertices={len(vertices)} edges={len(edges)} "
      f"coastal edges={len(coast_edges)} coastal vertices={len(coast_vertices)}")
neighbours = {h: [(h[0] + d[0], h[1] + d[1]) for d in dirs if (h[0] + d[0], h[1] + d[1]) in hexes] for h in hexes}
print("adjacent hex pairs:", sum(len(v) for v in neighbours.values()) // 2)

print("\n=== 5. Number-token placement acceptance (Monte Carlo, 200k shuffles) ===")
tokens = [2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12]
pips = {2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 8: 5, 9: 4, 10: 3, 11: 2, 12: 1}
print("tokens:", len(tokens), "| total pips:", sum(pips[t] for t in tokens))


def trial():
    desert = random.choice(hexes)
    shuffled = tokens[:]
    random.shuffle(shuffled)
    it = iter(shuffled)
    return {h: (None if h == desert else next(it)) for h in hexes}


def no_adjacent_red(a):
    return all(not (n in (6, 8) and a[m] in (6, 8)) for h, n in a.items() for m in neighbours[h])


def no_adjacent_red_or_equal(a):
    if not no_adjacent_red(a):
        return False
    return all(n is None or a[m] != n for h, n in a.items() for m in neighbours[h])


N = 200_000
ok_red = ok_strict = 0
for _ in range(N):
    a = trial()
    ok_red += no_adjacent_red(a)
    ok_strict += no_adjacent_red_or_equal(a)
print(f"no adjacent 6/8:                         {ok_red / N:.2%} accepted (~{N / ok_red:.1f} tries/board)")
print(f"no adjacent 6/8 and no equal neighbours: {ok_strict / N:.2%} accepted (~{N / ok_strict:.1f} tries/board)")

print("\n=== 6. Component arithmetic ===")
print("resource cards 5 x 19 =", 5 * 19)
print("development deck 14+5+2+2+2 =", 14 + 5 + 2 + 2 + 2)
print("terrain 4+4+4+3+3+1 =", 4 + 4 + 4 + 3 + 3 + 1)
print("harbours 4 generic + 5 specific =", 4 + 5)
