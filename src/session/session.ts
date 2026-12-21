import type { ColourId, GameConfigPatch, PresetId, SeatId } from '../engine';
import type {
  GoodbyeReason,
  LobbyRejectCode,
  LobbyState,
  RejectCode,
  StartPlan,
  StartBlocker,
} from '../protocol';
import type { Observable } from './observable';

/**
 * What the UI talks to. It is written once and must run unchanged against HostSession and
 * ClientSession (docs/02-architecture/session-abstraction.md). There is no hot-seat: one device,
 * one seat (D-051).
 */
export type SessionStatus =
  'joining' | 'lobby' | 'starting' | 'playing' | 'paused' | 'ended' | 'closed';

export type CloseReason =
  | { kind: 'left' }
  | { kind: 'kicked' }
  | { kind: 'host_closed' }
  | { kind: 'host_lost' }
  | { kind: 'rejected'; code: RejectCode }
  | { kind: 'connection_failed' }
  | { kind: 'bad_pairing'; detail: string };

export type ConnectionHealth = 'ok' | 'unstable' | 'lost';

export type SessionError =
  | { code: 'NOT_HOST' }
  | { code: 'NOT_IN_LOBBY' }
  | {
      code: 'REFUSED';
      reason: string;
      blockers?: StartBlocker[];
      issues?: { path: string; message: string }[];
    }
  | { code: 'LOBBY_REJECT'; reason: LobbyRejectCode }
  | { code: 'CLOSED' };

export type SessionResult = { ok: true } | { ok: false; error: SessionError };

export interface ProfilePatch {
  name?: string;
  colour?: ColourId;
}

export interface GameSession {
  readonly role: 'host' | 'client';
  readonly status: Observable<SessionStatus>;
  /** The lobby as the host last sent it (the host's own view for the host). Null before joining. */
  readonly lobby: Observable<LobbyState | null>;
  /** This device's seat. Null until the host has assigned one. */
  readonly mySeat: Observable<SeatId | null>;
  /** Link health: for a client, the link to the host; for the host, the worst seat. */
  readonly connection: Observable<ConnectionHealth>;
  /** Why the session ended, once `status` is `closed`. */
  readonly closeReason: Observable<CloseReason | null>;
  /** The last request the host refused (for a toast). Cleared by `clearRejection`. */
  readonly lastRejection: Observable<LobbyRejectCode | null>;
  /** The game parameters once the host has started (the engine takes over in S1-M5). */
  readonly startPlan: Observable<StartPlan | null>;

  setProfile(patch: ProfilePatch): Promise<SessionResult>;
  setReady(ready: boolean): Promise<SessionResult>;
  clearRejection(): void;
  leave(): Promise<void>;
}

/** The host-only lobby controls. A client session has none of these. */
export interface HostControls {
  /** Rename or recolour any seat. */
  setSeatProfile(seat: SeatId, patch: ProfilePatch): Promise<SessionResult>;
  updateConfig(patch: GameConfigPatch): Promise<SessionResult>;
  /** Replaces every rule option with a preset (Standard, Quick, Long, Beginner, Two players). */
  applyPreset(id: PresetId): Promise<SessionResult>;
  kick(seat: SeatId): Promise<SessionResult>;
  /** Why Start is disabled right now. Empty means it can start. */
  startBlockers(): StartBlocker[];
  start(): Promise<SessionResult>;
}

export type { GoodbyeReason };
