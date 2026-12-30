import type { Transport } from '../transport';

/**
 * How the app talks to the relay (ADR-014). The other side, with the description of the messages, is
 * relay/src/worker.ts.
 */
export const RELAY_PROTOCOL = 'hexlan-relay';

/** Without the characters that look like others: I, L, O, 0 and 1. */
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const ROOM_CODE_LENGTH = 6;

/** What somebody typed as a room code, or null when it cannot be one. */
export function readRoomCode(text: string): string | null {
  const code = text.toUpperCase().replace(/[\s-]/g, '');
  const good = new RegExp(`^[${ROOM_CODE_ALPHABET}]{${ROOM_CODE_LENGTH}}$`).test(code);
  return good ? code : null;
}

export type RelayProblem =
  /** No internet, or the relay does not answer; also what a used-up allowance can look like. */
  | 'unreachable'
  /** The free allowance of today is used up. */
  | 'spent'
  | 'no_room'
  | 'host_away'
  | 'full'
  /** Somebody else hosts under this code. */
  | 'taken'
  | 'slow_down';

const PROBLEMS: Readonly<Record<number, RelayProblem>> = {
  4403: 'taken',
  4404: 'no_room',
  4405: 'host_away',
  4408: 'slow_down',
  4409: 'full',
  4429: 'spent',
};
export const problemOf = (closeCode: number): RelayProblem => PROBLEMS[closeCode] ?? 'unreachable';

/** The part of a WebSocket that is used, so that tests can bring their own. */
export interface RelaySocket {
  onmessage: ((event: { data: unknown }) => void) | null;
  onclose: ((event: { code: number }) => void) | null;
  send(text: string): void;
  close(): void;
}

export interface RelayTimers {
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
  setInterval(fn: () => void, ms: number): unknown;
  clearInterval(handle: unknown): void;
}

export interface RelayDeps {
  /** `wss://...`, without a slash at the end. */
  url: string;
  openSocket(url: string, protocols: string[]): RelaySocket;
  timers: RelayTimers;
  now(): number;
}

/** A player's connection to the host through the relay. */
export interface RelayLink extends Transport {
  /** Asks the relay for a sign of life. Without one the link closes soon, instead of after a long silence. */
  probe(): void;
  /** What the connection did, for the screen that says it failed. */
  report(): string[];
  /** Why it was closed. Null while it is open, and when the host or this phone closed it. */
  readonly problem: RelayProblem | null;
}

/** How long to wait for the relay to say "ok". */
export const RELAY_ANSWER_MS = 10_000;

/**
 * How long a probe waits. A phone that was locked often has a socket that looks open and is dead, and its clock may
 * have stood still, so silence cannot be measured then.
 */
export const RELAY_PROBE_MS = 4_000;

/** The wait before the next attempt, longer each time. */
export const retryDelay = (attempt: number): number => Math.min(15_000, 1000 * 2 ** attempt);
