import { readFileSync } from 'node:fs';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  MAX_COMPACT_BYTES,
  buildSdp,
  chooseCandidates,
  candidateRoom,
  confirmationCode,
  crc16,
  decodeCompact,
  encodeCompact,
  fromText,
  parseSdp,
  payloadFromText,
  payloadToText,
  toText,
  type SignalPayload,
} from '.';

const fp = (seed: number) => Uint8Array.from({ length: 32 }, (_, i) => (i * 7 + seed) & 0xff);
const offer = (over: Partial<SignalPayload> = {}): SignalPayload => ({
  type: 'offer',
  pairingId: 0x12345678,
  seatHint: 1,
  rejoin: false,
  ufrag: 'abcd',
  pwd: 'abcdefghijklmnopqrstuvwx',
  fingerprint: fp(1),
  candidates: [
    { kind: 'ipv4', ip: '192.168.1.20', port: 54321 },
    { kind: 'ipv4', ip: '10.0.0.5', port: 40000 },
    { kind: 'ipv4', ip: '172.16.4.9', port: 50000 },
  ],
  ...over,
});

function bytesOf(p: SignalPayload): Uint8Array {
  const r = encodeCompact(p);
  if (!r.ok) throw new Error(`encode failed ${JSON.stringify(r.error)}`);
  return r.value;
}

const hex = (b: Uint8Array) => Buffer.from(b).toString('hex');

describe('CRC-16/CCITT-FALSE', () => {
  it('matches the standard check value for "123456789"', () => {
    expect(crc16(Uint8Array.from(Buffer.from('123456789')))).toBe(0x29b1);
  });
});

describe('compact codec', () => {
  it('a standard three-candidate offer is exactly 94 bytes', () => {
    expect(bytesOf(offer()).length).toBe(94);
  });

  it('matches the frozen test vector in both directions', () => {
    const v = JSON.parse(readFileSync('tests/fixtures/qr/compact-offer-v1.json', 'utf8')) as {
      hex: string;
      bytes: number;
      payload: { fingerprintFirstBytes: number[] } & Record<string, unknown>;
    };
    const p = offer();
    expect(hex(bytesOf(p))).toBe(v.hex);
    const decoded = decodeCompact(Uint8Array.from(Buffer.from(v.hex, 'hex')));
    expect(decoded.ok).toBe(true);
    if (!decoded.ok) return;
    const { fingerprint, ...rest } = decoded.value;
    const { fingerprintFirstBytes, ...expected } = v.payload;
    expect(rest).toEqual(expected);
    expect([...fingerprint.subarray(0, 4)]).toEqual(fingerprintFirstBytes);
  });

  it('round-trips answers, rejoin offers, IPv6 and mDNS candidates', () => {
    const cases: SignalPayload[] = [
      offer({ type: 'answer', seatHint: 0xff }),
      offer({ rejoin: true, seatHint: 2 }),
      offer({ candidates: [{ kind: 'ipv6', ip: 'fd00:0:0:0:1:2:3:4', port: 1 }] }),
      offer({
        candidates: [{ kind: 'mdns', uuid: '12345678-1234-1234-1234-123456789abc', port: 65535 }],
      }),
      offer({ candidates: [] }),
    ];
    for (const p of cases) expect(decodeCompact(bytesOf(p))).toEqual({ ok: true, value: p });
  });

  it('accepts a short IPv6 form with ::', () => {
    const r = decodeCompact(
      bytesOf(offer({ candidates: [{ kind: 'ipv6', ip: 'fd00::1', port: 9 }] })),
    );
    expect(r.ok && r.value.candidates[0]).toEqual({
      kind: 'ipv6',
      ip: 'fd00:0:0:0:0:0:0:1',
      port: 9,
    });
  });

  it('refuses to encode a payload over 120 bytes', () => {
    const r = encodeCompact(offer({ pwd: 'p'.repeat(100), ufrag: 'u'.repeat(30) }));
    expect(!r.ok && r.error.kind).toBe('payload_too_large');
    expect(MAX_COMPACT_BYTES).toBe(120);
  });

  it('refuses to encode invalid fields', () => {
    for (const bad of [
      offer({ pairingId: -1 }),
      offer({ pairingId: 2 ** 32 }),
      offer({ seatHint: 256 }),
      offer({ ufrag: '' }),
      offer({ ufrag: 'a b' }),
      offer({ fingerprint: new Uint8Array(31) }),
      offer({ candidates: [{ kind: 'ipv4', ip: '300.1.1.1', port: 1 }] }),
      offer({ candidates: [{ kind: 'ipv4', ip: '1.1.1.1', port: 70000 }] }),
      offer({
        candidates: Array.from({ length: 7 }, () => ({
          kind: 'ipv4' as const,
          ip: '1.1.1.1',
          port: 1,
        })),
      }),
    ]) {
      expect(encodeCompact(bad).ok).toBe(false);
    }
  });

  it('rejects every single-byte corruption of a valid payload', () => {
    const good = bytesOf(offer());
    for (let i = 0; i < good.length; i++) {
      const bad = Uint8Array.from(good);
      bad[i] = (bad[i] ?? 0) ^ 0x01;
      expect(decodeCompact(bad).ok).toBe(false);
    }
  });

  it('rejects truncated, oversize, wrong-magic and wrong-version input', () => {
    const good = bytesOf(offer());
    expect(decodeCompact(good.subarray(0, 40))).toEqual({
      ok: false,
      error: { kind: 'too_short' },
    });
    expect(decodeCompact(new Uint8Array(200))).toEqual({ ok: false, error: { kind: 'too_long' } });
    const magic = Uint8Array.from(good);
    magic[0] = 0xa8;
    expect(decodeCompact(magic)).toEqual({ ok: false, error: { kind: 'bad_magic' } });
    // A correct CRC over a changed version still fails on the version.
    const ver = Uint8Array.from(good);
    ver[1] = 2;
    const crc = crc16(ver.subarray(0, ver.length - 2));
    ver[ver.length - 2] = crc >>> 8;
    ver[ver.length - 1] = crc & 0xff;
    expect(decodeCompact(ver)).toEqual({
      ok: false,
      error: { kind: 'unsupported_version', version: 2 },
    });
  });

  it('rejects reserved flag bits and inconsistent lengths even with a valid CRC', () => {
    const reseal = (b: Uint8Array) => {
      const crc = crc16(b.subarray(0, b.length - 2));
      b[b.length - 2] = crc >>> 8;
      b[b.length - 1] = crc & 0xff;
      return b;
    };
    const good = bytesOf(offer());
    const flags = reseal(Uint8Array.from(good).fill(0x10, 2, 3));
    expect(decodeCompact(flags)).toEqual({ ok: false, error: { kind: 'reserved_bits' } });
    const lenPrefix = Uint8Array.from(good);
    lenPrefix[8] = 200; // ufrag length runs past the buffer
    expect(decodeCompact(reseal(lenPrefix)).ok).toBe(false);
    const count = Uint8Array.from(good);
    count[70] = 5; // says 5 candidates, 3 present
    expect(decodeCompact(reseal(count)).ok).toBe(false);
  });

  it('never throws on arbitrary bytes, and anything it accepts re-encodes identically', async () => {
    await fc.assert(
      fc.property(fc.uint8Array({ minLength: 0, maxLength: 160 }), (bytes) => {
        const r = decodeCompact(bytes);
        if (r.ok) expect(hex(bytesOf(r.value))).toBe(hex(bytes));
      }),
      { numRuns: 500 },
    );
  });

  it('round-trips arbitrary valid payloads', async () => {
    const ipv4 = fc
      .tuple(
        fc.integer({ min: 0, max: 255 }),
        fc.integer({ min: 0, max: 255 }),
        fc.integer({ min: 0, max: 255 }),
        fc.integer({ min: 0, max: 255 }),
      )
      .map((o) => o.join('.'));
    const cand = fc.record({
      kind: fc.constant('ipv4' as const),
      ip: ipv4,
      port: fc.integer({ min: 0, max: 65535 }),
    });
    const ascii = (min: number, max: number) =>
      fc.string({
        unit: fc.integer({ min: 0x21, max: 0x7e }).map((c) => String.fromCharCode(c)),
        minLength: min,
        maxLength: max,
      });
    await fc.assert(
      fc.property(
        fc.record({
          type: fc.constantFrom('offer' as const, 'answer' as const),
          pairingId: fc.integer({ min: 0, max: 0xffffffff }),
          seatHint: fc.integer({ min: 0, max: 255 }),
          rejoin: fc.boolean(),
          ufrag: ascii(1, 8),
          pwd: ascii(1, 30),
          fingerprint: fc.uint8Array({ minLength: 32, maxLength: 32 }),
          candidates: fc.array(cand, { maxLength: 6 }),
        }),
        (p) => {
          const r = encodeCompact(p);
          if (!r.ok) return;
          expect(decodeCompact(r.value)).toEqual({ ok: true, value: p });
        },
      ),
    );
  });
});

describe('text form', () => {
  it('round-trips bytes of every length and tolerates whitespace and padding', async () => {
    await fc.assert(
      fc.property(fc.uint8Array({ minLength: 1, maxLength: 130 }), (bytes) => {
        const text = toText(bytes);
        expect(text).toMatch(/^[A-Za-z0-9_-]+$/);
        const back = fromText(`  ${text.slice(0, 7)}\n${text.slice(7)}==\t`);
        expect(back.ok && hex(back.value)).toBe(hex(bytes));
      }),
    );
  });

  it('carries a payload and rejects garbage', () => {
    const p = offer();
    const text = payloadToText(p);
    expect(text.ok && payloadFromText(text.value)).toEqual({ ok: true, value: p });
    expect(fromText('').ok).toBe(false);
    expect(fromText('not valid!').ok).toBe(false);
    expect(payloadFromText('AAAA').ok).toBe(false);
    expect(fromText('x'.repeat(401)).ok).toBe(false);
  });
});

const chromeOffer = [
  'v=0',
  'o=- 4611731400430051336 2 IN IP4 127.0.0.1',
  's=-',
  't=0 0',
  'a=group:BUNDLE 0',
  'a=extmap-allow-mixed',
  'a=msid-semantic: WMS',
  'm=application 9 UDP/DTLS/SCTP webrtc-datachannel',
  'c=IN IP4 0.0.0.0',
  'a=candidate:1 1 udp 2113937151 192.168.1.20 54321 typ host generation 0 network-cost 999',
  'a=candidate:2 1 udp 2113939711 fd00::1234 50000 typ host generation 0',
  'a=candidate:3 1 udp 2113937151 127.0.0.1 54322 typ host generation 0',
  'a=candidate:4 1 udp 1677729535 203.0.113.9 40000 typ srflx raddr 0.0.0.0 rport 0 generation 0',
  'a=ice-ufrag:Ab3d',
  'a=ice-pwd:abcdefghijklmnopqrstuvwx',
  'a=ice-options:trickle',
  `a=fingerprint:sha-256 ${[...fp(1)].map((b) => b.toString(16).toUpperCase().padStart(2, '0')).join(':')}`,
  'a=setup:actpass',
  'a=mid:0',
  'a=sctp-port:5000',
  'a=max-message-size:262144',
  '',
].join('\r\n');

const CHROME_CANDIDATES = [
  { kind: 'ipv4', ip: '192.168.1.20', port: 54321 },
  { kind: 'ipv6', ip: 'fd00::1234', port: 50000 },
];

describe('SDP', () => {
  it('rebuilds an SDP that parses back to the same fields', () => {
    const p = offer();
    const parsed = parseSdp(buildSdp(p));
    expect(parsed.ok && parsed.value).toEqual({
      ufrag: p.ufrag,
      pwd: p.pwd,
      fingerprint: p.fingerprint,
      candidates: p.candidates,
    });
  });

  it('uses actpass for an offer, active for an answer, and the pairing id in the origin line', () => {
    expect(buildSdp(offer())).toContain('a=setup:actpass');
    expect(buildSdp(offer({ type: 'answer' }))).toContain('a=setup:active');
    expect(buildSdp(offer())).toContain('o=- 305419896 2 IN IP4 127.0.0.1');
    expect(buildSdp(offer())).toContain(
      'a=candidate:0 1 udp 2130706431 192.168.1.20 54321 typ host generation 0',
    );
  });

  it('writes mDNS candidates as <uuid>.local and rebuilds decreasing priorities', () => {
    const sdp = buildSdp(
      offer({
        candidates: [{ kind: 'mdns', uuid: '12345678-1234-1234-1234-123456789abc', port: 5 }],
      }),
    );
    expect(sdp).toContain('12345678-1234-1234-1234-123456789abc.local 5 typ host');
    const sdp2 = buildSdp(offer());
    const prios = [...sdp2.matchAll(/udp (\d+) /g)].map((m) => Number(m[1]));
    expect(prios).toEqual([...prios].sort((a, b) => b - a));
  });

  it('reads a Chrome-style offer, dropping loopback and reflexive-free of surprises', () => {
    const noSrflx = chromeOffer.replace(/a=candidate:4[^\r]*\r\n/, '');
    const r = parseSdp(noSrflx);
    expect(r.ok && r.value.ufrag).toBe('Ab3d');
    expect(r.ok && r.value.candidates).toEqual(CHROME_CANDIDATES);
  });

  it('leaves out the TCP candidates Chrome lists beside the UDP ones', () => {
    const base = chromeOffer.replace(/a=candidate:4[^\r]*\r\n/, '');
    const tcp =
      'a=candidate:9 1 tcp 1518280447 192.168.1.20 9 typ host tcptype active generation 0\r\n';
    const r = parseSdp(`${base}${tcp}`);
    expect(r.ok && r.value.candidates).toEqual(CHROME_CANDIDATES);
  });

  it('asks for the fallback when it meets something it cannot carry', () => {
    const reason = (sdp: string) => {
      const r = parseSdp(sdp);
      return !r.ok && r.error.kind === 'unsupported_sdp';
    };
    expect(reason(chromeOffer)).toBe(true); // srflx candidate present
    const base = chromeOffer.replace(/a=candidate:4[^\r]*\r\n/, '');
    expect(reason(base.replace('sha-256', 'sha-1'))).toBe(true);
    expect(reason(`${base}m=audio 9 RTP/AVP 0\r\n`)).toBe(true);
    expect(reason(base.replace(/a=ice-pwd:[^\r]*\r\n/, ''))).toBe(true);
    expect(reason('')).toBe(true);
  });

  it('keeps at most three candidates, private IPv4 first, link-local last, and no loopback', () => {
    const v4 = (ip: string) => ({ kind: 'ipv4' as const, ip, port: 1 });
    const chosen = chooseCandidates([
      v4('169.254.1.1'),
      v4('127.0.0.1'),
      v4('192.168.0.2'),
      v4('10.0.0.2'),
      v4('172.16.0.2'),
      v4('192.168.0.3'),
    ]);
    expect(chosen.map((c) => c.kind === 'ipv4' && c.ip)).toEqual([
      '192.168.0.2',
      '10.0.0.2',
      '172.16.0.2',
    ]);
    expect(chooseCandidates([v4('169.254.1.1')]).length).toBe(1);
    const v6 = { kind: 'ipv6' as const, ip: 'fd00:0:0:0:0:0:0:1', port: 1 };
    // IPv6 as a second way, as long as there is room.
    const [a, b, c] = [v4('10.0.0.1'), v4('10.0.0.2'), v4('10.0.0.3')];
    expect(chooseCandidates([v6, a, v6, b])).toEqual([a, b, v6]);
    expect(chooseCandidates([v6, a, b, c])).toEqual([a, b, c]);
    // A VPN's own address does not take the place of the Wi-Fi's.
    const wide = { ...v6, ip: '2001:db8:0:0:0:0:0:1' };
    expect(chooseCandidates([v6, wide, a])).toEqual([a, wide]);
    expect(chooseCandidates([{ ...v6, ip: 'fe80::1' }, a])).toEqual([a]);
    // A phone's address on the mobile network is no use to the phone beside it (an Android, 2026-12-31).
    expect(chooseCandidates([v4('55.1.2.3'), v4('100.64.0.1'), a])).toEqual([a]);
    expect(chooseCandidates([v4('172.32.0.1')])).toEqual([v4('172.32.0.1')]);
    expect(chooseCandidates([v6])).toEqual([v6]);
    const m = (n: number) => ({
      kind: 'mdns' as const,
      uuid: `12345678-1234-1234-1234-12345678000${n}`,
      port: 1,
    });
    expect(chooseCandidates([m(1), m(2), m(3)])).toEqual([m(1), m(2)]);
    expect(chooseCandidates([m(1), a])).toEqual([a]);
  });

  it('always fits in a code, also with the longest keys a browser makes', async () => {
    const port = fc.integer({ min: 1, max: 65535 });
    const byte = fc.integer({ min: 0, max: 255 });
    const v4 = fc
      .tuple(fc.constantFrom('10.0', '192.168', '169.254', '55.1'), byte, byte, port)
      .map(([net, x, y, p]) => ({ kind: 'ipv4' as const, ip: `${net}.${x}.${y}`, port: p }));
    const v6 = port.map((p) => ({ kind: 'ipv6' as const, ip: '2001:db8:0:0:0:0:0:1', port: p }));
    await fc.assert(
      fc.property(fc.array(fc.oneof(v4, v6), { maxLength: 8 }), (all) => {
        // Firefox: 8 and 32 characters.
        const [ufrag, pwd] = ['a'.repeat(8), 'b'.repeat(32)];
        const candidates = chooseCandidates(all, candidateRoom(ufrag, pwd));
        expect(candidates.length > 0).toBe(all.length > 0);
        expect(bytesOf(offer({ ufrag, pwd, candidates })).length).toBeLessThanOrEqual(120);
      }),
    );
  });
});

describe('confirmation code', () => {
  it('is four digits, the same on both screens, and changes with the fingerprints', () => {
    const a = offer({ type: 'answer', fingerprint: fp(9) });
    const code = confirmationCode(offer(), a);
    expect(code).toMatch(/^\d{4}$/);
    expect(confirmationCode(offer(), a)).toBe(code);
    const codes = new Set(
      Array.from({ length: 30 }, (_, i) =>
        confirmationCode(offer(), offer({ type: 'answer', fingerprint: fp(i + 20) })),
      ),
    );
    expect(codes.size).toBeGreaterThan(5);
  });
});
