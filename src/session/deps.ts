import type { BotModule, Random } from '../bot';
import type { GameRecord, ReplayLog, SecretId } from '../engine';
import type { RelayLink, RelayRoom, RoomOptions, SignalingLink } from '../transport';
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

/**
 * Keeps the replays of finished games on this device (D-096). Nothing here ever rejects: what goes wrong with a replay
 * must not reach the game.
 */
export interface ReplayKeeper {
  /** Keeps a game that somebody has won, unless this device saves none, has it, or has thrown it away before. */
  add(log: ReplayLog, record: GameRecord): Promise<void>;
  /** The moves of a game this device keeps, to pass them on. Null when it is not here. */
  log(gameId: SecretId): Promise<ReplayLog | null>;
  /** Which of these games this device would like to have a replay of. */
  wants(gameIds: readonly SecretId[]): Promise<SecretId[]>;
}

/** Online play through the relay (ADR-014). */
export interface OnlineDeps {
  /** Opens this phone's room, for a host. */
  openRoom(options: RoomOptions): Pick<RelayRoom, 'wake' | 'close'>;
  /** Connects to the host of a room. */
  joinRoom(code: string): RelayLink;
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
  /** Where replays go (D-096). Without it none are kept, but the host still sends them to the others. */
  replays?: ReplayKeeper;
  /** Whether the player of this device drew a map, for the badge about it (D-111). Without it nobody did. */
  drewMap?(mapId: string): boolean;
  /** Without it there is no online play, and nothing of it is shown. */
  online?: OnlineDeps;
  /** Fetches the computer opponent when a game against it begins (ADR-012). Without it there is none. */
  loadBot?(): Promise<BotModule>;
  /** True while this person has asked for less motion; the computer then takes the shorter waits. */
  calm?(): boolean;
  /** For browser tests in development builds: the opponent draws these numbers and does not wait. */
  fixedOpponent?: { random: Random };
}
