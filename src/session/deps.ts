import type { SecretId } from '../engine';
import type { SignalingLink } from '../transport';
import type { GameHistory } from './history-exchange';

/**
 * Everything a session needs from the outside world. Randomness and time are injected so the
 * session logic is deterministic in tests; `src/app` supplies the real ones (crypto, Date, timers).
 */
export interface SessionTimers {
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
  setInterval(fn: () => void, ms: number): unknown;
  clearInterval(handle: unknown): void;
}

export interface SessionDeps {
  /** A new, unconnected link (PeerLink in the app, MemoryLink in tests). */
  createLink(): SignalingLink;
  /** Milliseconds on a monotonic clock. */
  now(): number;
  /** The calendar: milliseconds since 1970. Only for dates that are kept. */
  wallClock(): number;
  timers: SessionTimers;
  /** 32 random bits from a secure source. */
  random32(): number;
  /** A fresh 128-bit id as 22 base64url characters from a secure source. */
  randomSecretId(): SecretId;
  /** A fresh UUIDv4 for an action id. */
  randomUuid(): string;
  /** A fresh game seed from a secure source. */
  randomSeed(): string;
  /** The app version string sent in HELLO. */
  appVersion: string;
  /** Finished games on this device, exchanged with the people in them (D-081). Without it there is no exchange. */
  history?: GameHistory;
}
