import type {
  Action,
  GameConfig,
  GameConfigPatch,
  GameEvent,
  GameHints,
  GameRecord,
  GameStats,
  GameView,
  HexId,
  LiveStats,
  PresetId,
  ScenarioId,
  RejectReason,
  SeatId,
  SecretId,
} from '../engine';
import type {
  Emote,
  GameRejectCode,
  GoodbyeReason,
  LobbyRejectCode,
  LobbyState,
  RejectCode,
  ShownBadge,
  StartPlan,
  StartBlocker,
  TurnTimes,
} from '../protocol';
import type { RelayProblem } from '../transport';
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
  /** Nothing came from the other device: the network keeps them apart, or they are on different ones. */
  | { kind: 'unheard' }
  /** Online play (ADR-014) did not work. */
  | { kind: 'online'; problem: RelayProblem }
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

/** The result of an in-game action as the host decided it. */
export type ActionOutcome =
  | { ok: true; version: number }
  | { ok: false; reason: RejectReason | GameRejectCode | 'TIMEOUT' | 'CLOSED' };

/** What happened in the game, sent by the host once somebody has won (D-073). */
export interface GameSummary {
  stats: GameStats;
  durationMs: number;
  /** How long each player took (D-116). Null for a game begun before that was counted. */
  times: TurnTimes | null;
  /** What every phone keeps of this game (D-081). */
  record: GameRecord;
}

/** The time a player has left (D-077). */
export interface TurnClock {
  /** When it is up, on this device's own monotonic clock (`performance.now()` in the app). */
  endsAt: number;
  totalMs: number;
}

/** Somebody else has earned a badge that everybody hears about (D-111). */
export interface BadgeNews {
  seat: SeatId;
  badge: ShownBadge;
}

/** Another player shows something for a moment (D-117). Every one is a new object, so that the same one twice counts. */
export interface EmoteNews {
  seat: SeatId;
  emote: Emote;
}

/** The tile on which another player holds the robber before putting it down (D-130). */
export interface RobberHover {
  seat: SeatId;
  hex: HexId;
}

export interface ProfilePatch {
  name?: string;
  /** `#rrggbb` */
  paint?: string;
  /** The badges to show beside one's own name (D-111). */
  badges?: ShownBadge[];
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
  /** The game parameters once the host has started. */
  readonly startPlan: Observable<StartPlan | null>;
  /** This seat's view of the game: the only game data the UI may read. Null before the first STATE. */
  readonly game: Observable<GameView | null>;
  /** What this seat can do right now, for highlighting legal spots and enabling buttons. */
  readonly hints: Observable<GameHints | null>;
  /** The most recent events this seat may see (redacted), oldest first, at most 200. */
  readonly events: Observable<readonly GameEvent[]>;
  /** Seats that are offline while the game is paused. */
  readonly pausedSeats: Observable<readonly SeatId[]>;
  /**
   * The totals everybody may see, from the start of the game on; they stay after the end (D-110). Null before the
   * start. They change after `game` does.
   */
  readonly stats: Observable<LiveStats | null>;
  /** The totals of the whole game. Null until somebody has won. */
  readonly summary: Observable<GameSummary | null>;
  /** The turn timer. Null when it is off, or while the game is paused or over. */
  readonly clock: Observable<TurnClock | null>;

  /** The last badge another player has told everybody about, after the end. */
  readonly badgeNews: Observable<BadgeNews | null>;

  /** The last emote or badge another player has shown, during the game or after it. */
  readonly emoteNews: Observable<EmoteNews | null>;

  /** Where another player holds the robber right now. Null when nobody does; it ends when the robber is down. */
  readonly robberHover: Observable<RobberHover | null>;
  /** Shows the others on which tile this player holds the robber; null for none. Only while they have to move it. */
  /** The same for the pirate: a tile of the sea is its. */
  hoverRobber(hex: HexId | null): void;

  /**
   * Shows the others an emote, or a badge of one's own. False when it did not go out: outside a game, while the game
   * is paused, or sooner than EMOTE_GAP_MS after the last one.
   */
  sendEmote(emote: Emote): boolean;
  /** Tells the others about a badge this player has just earned. Only after the end, and once. */
  tellBadge(badge: ShownBadge): void;
  setProfile(patch: ProfilePatch): Promise<SessionResult>;
  setReady(ready: boolean): Promise<SessionResult>;
  clearRejection(): void;
  /** Asks the host to apply a game action. The host's engine is the only judge. */
  act(action: Action): Promise<ActionOutcome>;
  leave(): Promise<void>;
}

/** The host-only lobby controls. A client session has none of these. */
export interface HostControls {
  /** Rename or repaint any seat. */
  setSeatProfile(seat: SeatId, patch: ProfilePatch): Promise<SessionResult>;
  /** Says that the player in a seat is somebody from earlier games, whose phone has lost its id (D-083). */
  linkPlayer(seat: SeatId, playerId: SecretId): SessionResult;
  updateConfig(patch: GameConfigPatch): Promise<SessionResult>;
  /** Changes the number of players. Rules the host has not touched change to the ones for that number. */
  setPlayerCount(playerCount: GameConfig['playerCount']): Promise<SessionResult>;
  /** Replaces every rule option, the turn timer too, with a preset. */
  applyPreset(id: PresetId): Promise<SessionResult>;
  /** Plays a scenario of the Seas rules, or with null the game without them. */
  applyScenario(id: ScenarioId | null): Promise<SessionResult>;
  kick(seat: SeatId): Promise<SessionResult>;
  /** Why Start is disabled right now. Empty means it can start. */
  startBlockers(): StartBlocker[];
  start(): Promise<SessionResult>;
}

export type { GoodbyeReason };
