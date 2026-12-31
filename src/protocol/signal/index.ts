import { crc16 } from './crc16';
import { decodeCompact, encodeCompact } from './compact-codec';
import { fromText, toText } from './text';
import { err, ok, type Result } from '../result';
import type { SignalError, SignalPayload } from './types';

export { crc16 } from './crc16';
export {
  MAX_COMPACT_BYTES,
  candidateRoom,
  SIGNAL_MAGIC,
  SIGNAL_VERSION,
  decodeCompact,
  encodeCompact,
} from './compact-codec';
export { buildSdp, candidateLine, candidatePriority, chooseCandidates, parseSdp } from './sdp';
export type { SdpFields } from './sdp';
export { fromText, toText } from './text';
export { SEAT_HINT_ANY } from './types';
export type { SignalCandidate, SignalError, SignalPayload } from './types';

/** The text a person can paste or read out for a payload. */
export function payloadToText(p: SignalPayload): Result<string, SignalError> {
  const bytes = encodeCompact(p);
  return bytes.ok ? ok(toText(bytes.value)) : err(bytes.error);
}

export function payloadFromText(text: string): Result<SignalPayload, SignalError> {
  const bytes = fromText(text);
  return bytes.ok ? decodeCompact(bytes.value) : err(bytes.error);
}

/**
 * A short code both screens can show so players confirm they paired the intended devices (Q-16
 * working default, four digits since the first phone test). Derived from the pairing id and both DTLS fingerprints.
 */
export function confirmationCode(offer: SignalPayload, answer: SignalPayload): string {
  const id = offer.pairingId;
  const bytes = Uint8Array.from([
    (id >>> 24) & 0xff,
    (id >>> 16) & 0xff,
    (id >>> 8) & 0xff,
    id & 0xff,
    ...offer.fingerprint,
    ...answer.fingerprint,
  ]);
  return String(crc16(bytes) % 10_000).padStart(4, '0');
}
