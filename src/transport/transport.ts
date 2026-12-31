import {
  MAX_MESSAGE_BYTES,
  err,
  ok,
  utf8ByteLength,
  type Result,
  type SignalPayload,
} from '../protocol';

/**
 * One reliable, ordered, bidirectional text channel between two devices.
 * The protocol layer puts JSON text on it (docs/04-networking/webrtc-architecture.md).
 *
 * The state is deliberately simple: `connecting`, `open`, `unstable` (the link is probably
 * recovering, for example ICE `disconnected`) and `closed`. There is no `reconnecting`: `closed` is
 * terminal and a new pairing makes a new Transport (docs/04-networking/disconnection-and-reconnection.md).
 */
export type TransportState = 'connecting' | 'open' | 'unstable' | 'closed';

export type SendError =
  { kind: 'not_open'; state: TransportState } | { kind: 'too_large'; bytes: number };

export type Unsubscribe = () => void;

export interface Transport {
  readonly state: TransportState;
  /** Sends one text message. Refuses messages over the protocol size limit and a link that is not open. */
  send(text: string): Result<void, SendError>;
  /** Closes the link. Safe to call more than once. */
  close(): void;
  onMessage(listener: (text: string) => void): Unsubscribe;
  /** Called on every state change, not with the state at subscription time. */
  onState(listener: (state: TransportState) => void): Unsubscribe;
}

/** The checks every implementation shares, so the memory and WebRTC transports refuse the same things. */
export function checkSend(state: TransportState, text: string): Result<void, SendError> {
  if (state !== 'open' && state !== 'unstable') return err({ kind: 'not_open', state });
  const bytes = utf8ByteLength(text);
  if (bytes > MAX_MESSAGE_BYTES) return err({ kind: 'too_large', bytes });
  return ok(undefined);
}

/** A small typed listener set used by the implementations. */
export class Emitter<T> {
  private readonly listeners = new Set<(value: T) => void>();

  on(listener: (value: T) => void): Unsubscribe {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  emit(value: T): void {
    for (const l of [...this.listeners]) l(value);
  }
}

/**
 * A Transport that is created by exchanging two signalling payloads by hand (QR or pasted text).
 * `PeerLink` is the real one; `MemoryLinkHub` makes in-memory ones for tests.
 */
export interface SignalingLink extends Transport {
  readonly pairingId: number | null;
  createOffer(options: {
    pairingId: number;
    seatHint: number;
    rejoin: boolean;
  }): Promise<Result<SignalPayload, unknown>>;
  acceptOffer(offer: SignalPayload): Promise<Result<SignalPayload, unknown>>;
  acceptAnswer(answer: SignalPayload): Promise<Result<void, unknown>>;
  /**
   * What happened while connecting, one line each, for a person to report from a real device
   * (REQ-NET-17). Local network addresses only; no keys or passwords. Readable after close.
   */
  report?(): string[];
  /** True when this device has tried and nothing at all has come from the other one. Readable after close. */
  unheard?(): boolean;
}
