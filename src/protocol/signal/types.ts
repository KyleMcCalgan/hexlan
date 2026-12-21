/**
 * A connection offer or answer, reduced to what a data-channel-only WebRTC connection needs.
 * Wire format: docs/04-networking/qr-payload-codec.md. It is a wire format: change it only with a version bump.
 */
export type SignalCandidate =
  | { kind: 'ipv4'; ip: string; port: number }
  | { kind: 'ipv6'; ip: string; port: number }
  | { kind: 'mdns'; uuid: string; port: number };

export interface SignalPayload {
  type: 'offer' | 'answer';
  /** 32-bit random value, fresh per OFFER; the ANSWER echoes it. */
  pairingId: number;
  /** Seat index offered (0 to 3), or 0xff for "any free seat". */
  seatHint: number;
  /** The offer is a rejoin of an existing seat. */
  rejoin: boolean;
  ufrag: string;
  pwd: string;
  /** DTLS certificate SHA-256, 32 raw bytes. */
  fingerprint: Uint8Array;
  /** In preference order. Priorities are rebuilt from the order. */
  candidates: SignalCandidate[];
}

export type SignalError =
  | { kind: 'too_short' }
  | { kind: 'too_long' }
  | { kind: 'bad_magic' }
  | { kind: 'bad_crc' }
  | { kind: 'unsupported_version'; version: number }
  | { kind: 'reserved_bits' }
  | { kind: 'malformed' }
  | { kind: 'unsupported_sdp'; reason: string }
  | { kind: 'payload_too_large'; bytes: number }
  | { kind: 'bad_text' };

export const SEAT_HINT_ANY = 0xff;
