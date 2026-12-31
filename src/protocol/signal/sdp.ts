import { err, ok, type Result } from '../result';
import { candidateRoom } from './compact-codec';
import type { SignalCandidate, SignalError, SignalPayload } from './types';

/**
 * Converts between a browser's SDP and the fields we carry, and rebuilds a standard SDP from a
 * payload with a fixed template (docs/04-networking/webrtc-architecture.md, "Reconstructing a
 * standard SDP"). The rebuilt SDP is never transmitted: both sides build it locally.
 */

export type SdpFields = Pick<SignalPayload, 'ufrag' | 'pwd' | 'fingerprint' | 'candidates'>;

const unsupported = (reason: string): { ok: false; error: SignalError } =>
  err({ kind: 'unsupported_sdp', reason });

/**
 * Reads the lines we carry. TCP candidates are left out (we keep UDP host candidates only;
 * Chrome lists TCP ones beside them once it may show real addresses). Anything else we cannot
 * represent (another media section, a fingerprint that is not sha-256, relay or reflexive
 * candidates) is reported as `unsupported_sdp` so the caller can use the deflated-SDP fallback.
 */
export function parseSdp(sdp: string): Result<SdpFields, SignalError> {
  const lines = sdp.split(/\r?\n/).filter((l) => l !== '');
  if (lines.filter((l) => l.startsWith('m=')).length !== 1)
    return unsupported('not exactly one media section');
  if (!lines.some((l) => l.startsWith('m=application ')))
    return unsupported('not a data channel section');
  let ufrag: string | null = null;
  let pwd: string | null = null;
  let fingerprint: Uint8Array | null = null;
  const candidates: SignalCandidate[] = [];
  for (const line of lines) {
    if (line.startsWith('a=ice-ufrag:')) ufrag = line.slice('a=ice-ufrag:'.length).trim();
    else if (line.startsWith('a=ice-pwd:')) pwd = line.slice('a=ice-pwd:'.length).trim();
    else if (line.startsWith('a=fingerprint:')) {
      const m = /^a=fingerprint:sha-256 ([0-9A-Fa-f]{2}(?::[0-9A-Fa-f]{2}){31})$/.exec(line.trim());
      if (m?.[1] === undefined) return unsupported('fingerprint is not sha-256');
      fingerprint = Uint8Array.from(m[1].split(':').map((h) => parseInt(h, 16)));
    } else if (line.startsWith('a=candidate:')) {
      const parts = line.slice('a=candidate:'.length).trim().split(/\s+/);
      // foundation component protocol priority address port "typ" type ...
      const [, component, protocol, , address, portText, , type] = parts;
      if (protocol?.toLowerCase() !== 'udp') continue;
      if (type !== 'host') return unsupported(`candidate type ${type ?? '?'}`);
      if (component !== '1') continue; // RTCP component of a data channel does not exist; ignore
      const port = Number(portText);
      if (address === undefined || !Number.isInteger(port) || port < 0 || port > 0xffff)
        return unsupported('bad candidate');
      const c = candidateFrom(address, port);
      if (c === null) return unsupported('bad candidate address');
      candidates.push(c);
    }
  }
  if (ufrag === null || pwd === null) return unsupported('missing ice credentials');
  if (fingerprint === null) return unsupported('missing fingerprint');
  const chosen = chooseCandidates(candidates, candidateRoom(ufrag, pwd));
  return ok({ ufrag, pwd, fingerprint, candidates: chosen });
}

function candidateFrom(address: string, port: number): SignalCandidate | null {
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(address)) return { kind: 'ipv4', ip: address, port };
  const mdns = /^([0-9a-fA-F-]{36})\.local$/.exec(address);
  if (mdns?.[1] !== undefined) return { kind: 'mdns', uuid: mdns[1], port };
  if (address.includes(':')) return { kind: 'ipv6', ip: address, port };
  return null;
}

function isLoopback(c: SignalCandidate): boolean {
  return c.kind === 'ipv4'
    ? c.ip.startsWith('127.')
    : c.kind === 'ipv6' && (c.ip === '::1' || c.ip === '0:0:0:0:0:0:0:1');
}

function isLinkLocal(c: SignalCandidate): boolean {
  return c.kind === 'ipv4' && c.ip.startsWith('169.254.');
}

function isPrivate(c: SignalCandidate): boolean {
  return c.kind === 'ipv4' && /^(10|192\.168|172\.(1[6-9]|2\d|3[01]))\./.test(c.ip);
}

/**
 * Candidate filter (ice-and-connectivity, "Candidate filtering rules"): drop loopback; private IPv4 first, and then
 * no public one, which is the mobile network's; link-local last. One IPv6 address as a second way when there are at
 * most two IPv4. Without IPv4, two IPv6 or mDNS. What does not fit in `room` bytes is left out: Firefox has long
 * credentials.
 */
export function chooseCandidates(all: SignalCandidate[], room = 38): SignalCandidate[] {
  const usable = all.filter(
    (c) =>
      !isLoopback(c) &&
      !(c.kind === 'ipv6' && /^fe80/i.test(c.ip) && all.some((o) => o.kind === 'ipv4')),
  );
  const v4 = usable.filter((c) => c.kind === 'ipv4');
  const routable = v4.filter((c) => !isLinkLocal(c));
  const local = routable.filter(isPrivate);
  const preferred = [...(local.length > 0 ? local : routable), ...v4.filter(isLinkLocal)].slice(
    0,
    3,
  );
  const others = usable.filter((c) => c.kind !== 'ipv4');
  // An IPv6 address from fc00::/7 is often a VPN's.
  const isUla = (c: SignalCandidate) => c.kind === 'ipv6' && /^f[cd]/i.test(c.ip);
  const rest = [...others.filter((c) => !isUla(c)), ...others.filter(isUla)];
  const second = preferred.length < 3 ? rest.filter((c) => c.kind === 'ipv6').slice(0, 1) : [];
  const chosen = preferred.length === 0 ? rest.slice(0, 2) : [...preferred, ...second];
  let left = room;
  return chosen.filter((c) => (left -= c.kind === 'ipv4' ? 7 : 19) >= 0);
}

/** Candidate priority from its position (host type preference 126, then falling local preference). */
export function candidatePriority(index: number): number {
  return (126 << 24) + ((65535 - index) << 8) + 255;
}

function hex(bytes: Uint8Array): string {
  return [...bytes].map((b) => b.toString(16).toUpperCase().padStart(2, '0')).join(':');
}

function address(c: SignalCandidate): string {
  return c.kind === 'ipv4' || c.kind === 'ipv6' ? c.ip : `${c.uuid}.local`;
}

/** One candidate as browsers write it. The foundation is what makes it a new one to them. */
export function candidateLine(c: SignalCandidate, index: number, foundation = index): string {
  return `candidate:${foundation} 1 udp ${candidatePriority(index)} ${address(c)} ${c.port} typ host generation 0`;
}

/** Builds the SDP for `setRemoteDescription`. An offer is `actpass`, an answer is `active`. */
export function buildSdp(p: SignalPayload): string {
  const lines = [
    'v=0',
    `o=- ${p.pairingId} 2 IN IP4 127.0.0.1`,
    's=-',
    't=0 0',
    'a=group:BUNDLE 0',
    'a=msid-semantic: WMS',
    'm=application 9 UDP/DTLS/SCTP webrtc-datachannel',
    'c=IN IP4 0.0.0.0',
    `a=ice-ufrag:${p.ufrag}`,
    `a=ice-pwd:${p.pwd}`,
    `a=fingerprint:sha-256 ${hex(p.fingerprint)}`,
    `a=setup:${p.type === 'offer' ? 'actpass' : 'active'}`,
    'a=mid:0',
    'a=sctp-port:5000',
    'a=max-message-size:262144',
    ...p.candidates.map((c, i) => `a=${candidateLine(c, i)}`),
  ];
  return `${lines.join('\r\n')}\r\n`;
}
