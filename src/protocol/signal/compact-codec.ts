import { err, ok, type Result } from '../result';
import { crc16 } from './crc16';
import type { SignalCandidate, SignalError, SignalPayload } from './types';

/**
 * The compact binary codec, version 1. Layout and rules: docs/04-networking/qr-payload-codec.md.
 * A standard offer with three IPv4 candidates is 94 bytes (QR version 6 at ECC M).
 * Decoding never throws and never reads past the buffer.
 */
export const SIGNAL_MAGIC = 0xa7;
export const SIGNAL_VERSION = 1;
/** The encoder refuses larger payloads (QR v7 at ECC M carries 122 bytes). */
export const MAX_COMPACT_BYTES = 120;
/** Smallest valid payload: 8 header + 2 ufrag + 2 pwd + 32 fingerprint + 1 count + 2 crc, with one-character credentials and no candidates. */
const MIN_BYTES = 47;

/** The bytes left for candidates beside these credentials: an IPv4 entry takes 7, an IPv6 or mDNS entry 19. */
export function candidateRoom(ufrag: string, pwd: string): number {
  return MAX_COMPACT_BYTES - (MIN_BYTES - 2) - ufrag.length - pwd.length;
}

const MAX_DECODE_BYTES = 140;
const MAX_CANDIDATES = 6;

const FLAG_ANSWER = 0x01;
const FLAG_EXT = 0x04;
const FLAG_REJOIN = 0x08;
const FLAGS_RESERVED = 0xf0;

const CF_FAMILY_V6 = 0x04;
const CF_MDNS = 0x08;
const CF_RESERVED = 0xf3; // bits 0-1 type (host only), 4 tcp, 5-7

const ASCII = /^[\x21-\x7e]+$/;

export function encodeCompact(p: SignalPayload): Result<Uint8Array, SignalError> {
  if (p.fingerprint.length !== 32) return err({ kind: 'malformed' });
  if (p.candidates.length > MAX_CANDIDATES) return err({ kind: 'malformed' });
  if (!Number.isInteger(p.pairingId) || p.pairingId < 0 || p.pairingId > 0xffffffff)
    return err({ kind: 'malformed' });
  if (!Number.isInteger(p.seatHint) || p.seatHint < 0 || p.seatHint > 0xff)
    return err({ kind: 'malformed' });
  if (!ASCII.test(p.ufrag) || !ASCII.test(p.pwd) || p.ufrag.length > 255 || p.pwd.length > 255) {
    return err({ kind: 'malformed' });
  }
  const out: number[] = [];
  const ext = p.candidates.some((c) => c.kind !== 'ipv4');
  const flags =
    (p.type === 'answer' ? FLAG_ANSWER : 0) | (ext ? FLAG_EXT : 0) | (p.rejoin ? FLAG_REJOIN : 0);
  out.push(SIGNAL_MAGIC, SIGNAL_VERSION, flags);
  out.push(
    (p.pairingId >>> 24) & 0xff,
    (p.pairingId >>> 16) & 0xff,
    (p.pairingId >>> 8) & 0xff,
    p.pairingId & 0xff,
  );
  out.push(p.seatHint);
  out.push(p.ufrag.length, ...asciiBytes(p.ufrag));
  out.push(p.pwd.length, ...asciiBytes(p.pwd));
  out.push(...p.fingerprint);
  out.push(p.candidates.length);
  for (const c of p.candidates) {
    if (c.port < 0 || c.port > 0xffff || !Number.isInteger(c.port))
      return err({ kind: 'malformed' });
    if (c.kind === 'ipv4') {
      const octets = parseIpv4(c.ip);
      if (octets === null) return err({ kind: 'malformed' });
      out.push(0, ...octets);
    } else if (c.kind === 'ipv6') {
      const groups = parseIpv6(c.ip);
      if (groups === null) return err({ kind: 'malformed' });
      out.push(CF_FAMILY_V6, ...groups);
    } else {
      const bytes = parseUuid(c.uuid);
      if (bytes === null) return err({ kind: 'malformed' });
      out.push(CF_MDNS, ...bytes);
    }
    out.push((c.port >>> 8) & 0xff, c.port & 0xff);
  }
  const body = Uint8Array.from(out);
  const crc = crc16(body);
  const full = new Uint8Array(body.length + 2);
  full.set(body);
  full[body.length] = crc >>> 8;
  full[body.length + 1] = crc & 0xff;
  if (full.length > MAX_COMPACT_BYTES)
    return err({ kind: 'payload_too_large', bytes: full.length });
  return ok(full);
}

export function decodeCompact(bytes: Uint8Array): Result<SignalPayload, SignalError> {
  if (bytes.length < MIN_BYTES) return err({ kind: 'too_short' });
  if (bytes.length > MAX_DECODE_BYTES) return err({ kind: 'too_long' });
  if (bytes[0] !== SIGNAL_MAGIC) return err({ kind: 'bad_magic' });
  const stored = ((bytes[bytes.length - 2] ?? 0) << 8) | (bytes[bytes.length - 1] ?? 0);
  if (crc16(bytes.subarray(0, bytes.length - 2)) !== stored) return err({ kind: 'bad_crc' });
  const version = bytes[1] ?? 0;
  if (version !== SIGNAL_VERSION) return err({ kind: 'unsupported_version', version });
  const flags = bytes[2] ?? 0;
  if ((flags & FLAGS_RESERVED) !== 0 || (flags & 0x02) !== 0) return err({ kind: 'reserved_bits' });

  const end = bytes.length - 2; // everything before the CRC
  let pos = 3;
  const take = (n: number): Uint8Array | null => {
    if (pos + n > end) return null;
    const slice = bytes.subarray(pos, pos + n);
    pos += n;
    return slice;
  };
  const id = take(4);
  const hint = take(1);
  if (id === null || hint === null) return err({ kind: 'malformed' });
  const pairingId =
    (((id[0] ?? 0) << 24) | ((id[1] ?? 0) << 16) | ((id[2] ?? 0) << 8) | (id[3] ?? 0)) >>> 0;

  const readText = (): string | null => {
    const len = take(1);
    if (len === null) return null;
    const text = take(len[0] ?? 0);
    if (text === null) return null;
    let s = '';
    for (const b of text) {
      if (b < 0x21 || b > 0x7e) return null;
      s += String.fromCharCode(b);
    }
    return s.length > 0 ? s : null;
  };
  const ufrag = readText();
  const pwd = readText();
  const fp = take(32);
  const count = take(1);
  if (ufrag === null || pwd === null || fp === null || count === null)
    return err({ kind: 'malformed' });
  const n = count[0] ?? 0;
  if (n > MAX_CANDIDATES) return err({ kind: 'malformed' });
  const ext = (flags & FLAG_EXT) !== 0;
  const candidates: SignalCandidate[] = [];
  for (let i = 0; i < n; i++) {
    const cf = take(1);
    if (cf === null) return err({ kind: 'malformed' });
    const cflags = cf[0] ?? 0;
    if ((cflags & CF_RESERVED) !== 0) return err({ kind: 'reserved_bits' });
    const v6 = (cflags & CF_FAMILY_V6) !== 0;
    const mdns = (cflags & CF_MDNS) !== 0;
    if ((v6 || mdns) && !ext) return err({ kind: 'malformed' });
    if (v6 && mdns) return err({ kind: 'malformed' });
    const addr = take(v6 || mdns ? 16 : 4);
    const port = take(2);
    if (addr === null || port === null) return err({ kind: 'malformed' });
    const portNumber = ((port[0] ?? 0) << 8) | (port[1] ?? 0);
    if (mdns) candidates.push({ kind: 'mdns', uuid: formatUuid(addr), port: portNumber });
    else if (v6) candidates.push({ kind: 'ipv6', ip: formatIpv6(addr), port: portNumber });
    else candidates.push({ kind: 'ipv4', ip: [...addr].join('.'), port: portNumber });
  }
  if (pos !== end) return err({ kind: 'malformed' });
  return ok({
    type: (flags & FLAG_ANSWER) !== 0 ? 'answer' : 'offer',
    pairingId,
    seatHint: hint[0] ?? 0,
    rejoin: (flags & FLAG_REJOIN) !== 0,
    ufrag,
    pwd,
    fingerprint: Uint8Array.from(fp),
    candidates,
  });
}

function asciiBytes(text: string): number[] {
  return Array.from({ length: text.length }, (_, i) => text.charCodeAt(i));
}

// --- address helpers --------------------------------------------------------------------------

function parseIpv4(ip: string): number[] | null {
  const parts = ip.split('.');
  if (parts.length !== 4) return null;
  const octets = parts.map((p) => (/^\d{1,3}$/.test(p) ? Number(p) : NaN));
  return octets.every((o) => o >= 0 && o <= 255) ? octets : null;
}

/** Parses an IPv6 address (with optional `::`) to 16 bytes. Zone ids and embedded IPv4 are not supported. */
function parseIpv6(ip: string): number[] | null {
  if (!/^[0-9a-fA-F:]+$/.test(ip)) return null;
  const halves = ip.split('::');
  if (halves.length > 2) return null;
  const toGroups = (s: string): string[] | null => {
    if (s === '') return [];
    const g = s.split(':');
    return g.every((x) => /^[0-9a-fA-F]{1,4}$/.test(x)) ? g : null;
  };
  const head = toGroups(halves[0] ?? '');
  const tail = halves.length === 2 ? toGroups(halves[1] ?? '') : [];
  if (head === null || tail === null) return null;
  const missing = 8 - head.length - tail.length;
  if (halves.length === 1 ? missing !== 0 : missing < 1) return null;
  const groups = [...head, ...Array<string>(halves.length === 2 ? missing : 0).fill('0'), ...tail];
  return groups.flatMap((g) => {
    const v = parseInt(g, 16);
    return [v >>> 8, v & 0xff];
  });
}

function formatIpv6(b: Uint8Array): string {
  const groups: string[] = [];
  for (let i = 0; i < 16; i += 2) groups.push((((b[i] ?? 0) << 8) | (b[i + 1] ?? 0)).toString(16));
  return groups.join(':');
}

function parseUuid(uuid: string): number[] | null {
  const hex = uuid.replace(/-/g, '');
  if (!/^[0-9a-fA-F]{32}$/.test(hex)) return null;
  return Array.from({ length: 16 }, (_, i) => parseInt(hex.slice(i * 2, i * 2 + 2), 16));
}

function formatUuid(b: Uint8Array): string {
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
