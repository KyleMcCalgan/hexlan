import {
  MAX_MOVES,
  RULES_VERSION,
  applyAction,
  configForPlayers,
  createGame,
  finishBadges,
  finishStats,
  hashView,
  liveStats,
  makeRecord,
  hintsFromView,
  moveSchema,
  noteTimeout,
  presetConfig,
  seasConfig,
  withPreset,
  projectEventFor,
  projectFor,
  factsOf,
  legalPirateHexes,
  legalRobberHexes,
  type HexId,
  recordBadges,
  recordStats,
  splitView,
  startBadgeLog,
  startStats,
  type Action,
  type BadgeLog,
  type GameConfig,
  type GameConfigPatch,
  type GameEvent,
  type GameHints,
  type GameRecord,
  type GameState,
  type GameView,
  type LiveStats,
  type Move,
  type PresetId,
  type ScenarioId,
  type SeatId,
  type SecretId,
  type SeatSetup,
  type StatsLog,
} from '../engine';
import {
  addBot,
  setBot,
  HEARTBEAT_MS,
  EMOTE_GAP_MS,
  EMOTE_GAP_SLACK_MS,
  HELLO_DEADLINE_MS,
  PROTOCOL_VERSION,
  PRESENCE_OFFLINE_MS,
  PRESENCE_UNSTABLE_MS,
  closeLobby,
  closePairing,
  confirmStarted,
  createLobby,
  decode,
  encode,
  envelope,
  handleClientMessage,
  isCompatible,
  isOccupied,
  kick,
  leave,
  openPairing,
  outgoingFor,
  payloadFromText,
  payloadToText,
  setPresence,
  setProfile,
  linkPlayer,
  setReady,
  start,
  startBlockers,
  startGameMessage,
  updateConfig,
  type Emote,
  type HostLobby,
  type LobbyRejectCode,
  type ShownBadge,
  type LobbyResult,
  type LobbyState,
  type MessageBody,
  type RejectCode,
  type Outgoing,
  type StartBlocker,
  type StartPlan,
} from '../protocol';
import {
  hostConnected,
  hostFailed,
  hostReceiveAnswer,
  hostTick,
  startHostPairing,
  type HostPairing,
  type RelayRoom,
  type RoomStatus,
  type SignalingLink,
  type Transport,
} from '../transport';
import type { BotLevel } from '../bot';
import type { AppStorage } from '../persistence';
import {
  COMPUTER_PAINT,
  COMPUTER_PLAYERS,
  COMPUTER_TOKEN,
  computerGameConfig,
  computerLevel,
  computerRules,
  computerSeat,
  type Pace,
} from './computer';
import type { ComputerSeat } from './computer-seat';
import type { SessionDeps } from './deps';
import { loadOpponent, type Opponent } from './load-opponent';
import { GameSaver } from './game-saver';
import { startExchange, type HistoryExchange } from './history-exchange';
import { holdsRobber, inGame } from './in-game';
import { Store, type Observable } from './observable';
import { MAX_LOG_BYTES, replayMessages } from './replay-exchange';
import { SAVE_FORMAT_VERSION, otherSlot, type SavedGame, type Slot } from './saved-game';
import { startTimes, timesAfter, type TimesLog } from './turn-times';
import type {
  ActionOutcome,
  BadgeNews,
  EmoteNews,
  RobberHover,
  CloseReason,
  ConnectionHealth,
  GameSession,
  GameSummary,
  HostControls,
  ProfilePatch,
  SessionError,
  SessionResult,
  SessionStatus,
  TurnClock,
} from './session';
import { RESUME_MIN_MS, clockAfter, forcedAction, type HostClock } from './turn-clock';

/** Per-connection limits (docs/04-networking/message-protocol.md, rule 5). */
const MAX_MESSAGES_PER_SECOND = 30;
const MAX_CONSECUTIVE_INVALID = 10;
const OFFER_TTL_MS = 120_000;
const GOODBYE_LINGER_MS = 250;
const RESYNC_MIN_GAP_MS = 2_000;
const MAX_REMEMBERED_ACTIONS = 64;
const MAX_EVENT_LOG = 200;
/** More steps than finishing any turn takes; only a guard against a loop. */
const MAX_FORCED_STEPS = 12;

export type PairingPhase = 'offer_ready' | 'connecting' | 'joined' | 'failed' | 'cancelled';

/** What the UI shows while one player is being added. */
export interface PairingHandle {
  readonly seat: SeatId;
  readonly phase: Observable<PairingPhase>;
  /** The OFFER as text, to show as a QR or to copy. */
  readonly offerText: string;
  /** The two-digit code both screens show once the answer is in. */
  readonly confirmationCode: Observable<string | null>;
  readonly failure: Observable<string | null>;
  /** What the connection did, for the screen that says it failed. */
  report(): string[];
  /** The ANSWER from the joining phone (scanned or pasted). */
  submitAnswer(text: string): Promise<SessionResult>;
  cancel(): void;
}

interface Conn {
  link: Transport;
  /** Came through the relay, without a pairing: HELLO alone says which seat it gets. */
  online: boolean;
  seat: SeatId | null;
  n: number;
  lastSeen: number;
  windowStart: number;
  windowCount: number;
  invalidStreak: number;
  helloTimer: unknown;
  offs: (() => void)[];
  closed: boolean;
  /** A goodbye was sent: ignore anything further and close shortly. */
  closing: boolean;
  lastResyncAt: number;
  history: HistoryExchange | null;
}

export interface HostSessionOptions {
  hostName: string;
  /** This player's own id (D-081). */
  playerId?: SecretId;
  /** The colour this player would like (D-090). */
  paint?: string;
  /** The badges this player shows beside the name (D-111). */
  badges?: ShownBadge[];
  config?: GameConfig;
  /** The seed of its game, where it is not left to chance: the daily island. */
  seed?: string;
  /** Where the game is saved while it is played (D-082). Without it the game lives as long as the app. */
  saves?: SavesGetter;
}
type SavesGetter = () => AppStorage['saves'] | null;

/** A game against the computer. `botName` is what the opponent is called in the game. */
export interface ComputerGameOptions extends HostSessionOptions {
  level: BotLevel;
  botName: string;
  /** Its colour in the game before; without it the one this opponent likes. */
  botPaint?: string;
  pace?: Pace;
}

/**
 * The host: the authoritative lobby (and, from S1-M5, game) on this device. The host plays seat s0
 * through the same lobby code path as every remote seat. Only the host saves the game.
 */
export class HostSession implements GameSession, HostControls {
  readonly role = 'host' as const;
  readonly status = new Store<SessionStatus>('lobby');
  readonly lobby = new Store<LobbyState | null>(null);
  readonly mySeat = new Store<SeatId | null>('s0');
  readonly connection = new Store<ConnectionHealth>('ok');
  readonly closeReason = new Store<CloseReason | null>(null);
  readonly startPlan = new Store<StartPlan | null>(null);
  readonly lastRejection = new Store<LobbyRejectCode | null>(null);
  readonly game = new Store<GameView | null>(null);
  readonly hints = new Store<GameHints | null>(null);
  readonly events = new Store<readonly GameEvent[]>([]);
  readonly pausedSeats = new Store<readonly SeatId[]>([]);
  readonly stats = new Store<LiveStats | null>(null);
  readonly summary = new Store<GameSummary | null>(null);
  readonly clock = new Store<TurnClock | null>(null);
  readonly badgeNews = new Store<BadgeNews | null>(null);
  readonly emoteNews = new Store<EmoteNews | null>(null);
  readonly robberHover = new Store<RobberHover | null>(null);
  /** This phone's room for online play (ADR-014). Null until `openRoom`. */
  readonly room = new Store<RoomStatus | null>(null);

  private relay: Pick<RelayRoom, 'wake' | 'close'> | null = null;
  private host: HostLobby;
  /** The authoritative game, once started. Never leaves this class: clients get projections. */
  private engine: GameState | null = null;
  /** The running totals. They name hidden cards: before the end others get only what `liveStats` makes of them. */
  private statsLog: StatsLog | null = null;
  /** What the badges need (D-111). Null in a game that was begun before there were any. */
  private badgeLog: BadgeLog | null = null;
  /** How long each player takes (D-116). Null in a game that was begun before it was counted. */
  private times: TimesLog | null = null;
  /** Who has told the others about a badge: once per game. */
  private readonly badgeTold = new Set<SeatId>();
  /** When each player last showed an emote (D-117). By seat, so that a new connection does not start afresh. */
  private readonly emoteAt = new Map<SeatId, number>();
  /** Time played, pauses not counted: what is behind us, and since when it runs on (null: it stands still). */
  private playedMs = 0;
  private playingSince: number | null = null;
  private saver: GameSaver | null = null;
  /** Names this game for ever: in saves and in the players' histories. */
  private gameId: SecretId | null = null;
  /**
   * The moves so far, for the replay (D-096), with the players in `createGame` order. They tell everything that is
   * hidden, so nobody is sent them before the end. Null when there can be no replay.
   */
  private noted: { players: SeatSetup[]; moves: Move[]; bytes: number } | null = null;
  private turnClock: HostClock | null = null;
  private clockTimer: unknown = null;
  /** The time that was left when the game was paused. */
  private frozenMs: number | null = null;
  /** Finishing a turn whose time is up: the clock is set once, afterwards. */
  private forcing = false;
  /** The opponent's code, in a game against the computer (ADR-012). */
  private kit: Opponent | null = null;
  private opponent: ComputerSeat | null = null;
  /** How fast the computer moves. */
  pace: Pace = 'normal';
  /** The app is in the background. It only matters against the computer. */
  private hidden = false;
  private readonly absent = new Set<SeatId>();
  private readonly answered = new Map<SeatId, Map<string, ActionOutcome>>();
  private readonly conns = new Set<Conn>();
  private heartbeat: unknown = null;
  private pairing: {
    seat: SeatId;
    state: HostPairing;
    conn: Conn;
    link: SignalingLink;
    handle: Store<PairingPhase>;
    code: Store<string | null>;
    failure: Store<string | null>;
    expiry: unknown;
  } | null = null;

  private constructor(
    private readonly deps: SessionDeps,
    initial: HostLobby,
    private readonly saves: SavesGetter = () => null,
    private readonly seed?: string,
  ) {
    this.host = initial;
    this.lobby.set(initial.lobby);
    this.heartbeat = deps.timers.setInterval(() => {
      this.beat();
    }, HEARTBEAT_MS);
  }

  /** Creates a host session with the host in seat s0. */
  static create(
    deps: SessionDeps,
    options: HostSessionOptions,
  ): { ok: true; session: HostSession } | { ok: false; error: SessionError } {
    const created = createLobby({
      sessionId: deps.randomSecretId(),
      hostName: options.hostName,
      hostPlayerId: options.playerId,
      hostPaint: options.paint,
      hostBadges: options.badges,
      config: options.config ?? presetConfig('twoPlayer'),
    });
    if (!created.ok) return { ok: false, error: { code: 'REFUSED', reason: created.error.code } };
    return { ok: true, session: new HostSession(deps, created.host, options.saves, options.seed) };
  }

  /**
   * A lobby with the computer seated, for the host to press Start. The opponent's code is fetched first; without it
   * there is no session.
   */
  static async createComputerGame(
    deps: SessionDeps,
    options: ComputerGameOptions,
  ): Promise<{ ok: true; session: HostSession } | { ok: false; error: SessionError }> {
    let kit: Opponent;
    try {
      kit = await loadOpponent(deps);
    } catch {
      return { ok: false, error: { code: 'REFUSED', reason: 'OPPONENT_UNAVAILABLE' } };
    }
    const created = HostSession.create(deps, {
      ...options,
      config: options.config ?? computerGameConfig(),
    });
    if (!created.ok) return created;
    const { session } = created;
    const rules = computerRules({}, session.host.lobby.config);
    const added = rules.ok
      ? session.apply(
          addBot(session.host, 's0', {
            name: options.botName,
            playerId: COMPUTER_PLAYERS[options.level],
            seatToken: COMPUTER_TOKEN,
            paint: options.botPaint ?? COMPUTER_PAINT[options.level],
          }),
        )
      : session.refused({ code: 'NOT_OFFERED', issues: rules.issues });
    if (!added.ok) {
      void session.leave();
      return added;
    }
    session.kit = kit;
    session.pace = options.pace ?? 'normal';
    return { ok: true, session };
  }

  /**
   * Goes on with a saved game (D-082). It starts paused with every other seat away. The session id and the seat
   * tokens are the old ones, so each player comes back the same way as after a lost connection.
   *
   * A game against the computer starts playing at once; `opponent` is its code, loaded beforehand.
   */
  static resume(
    deps: SessionDeps,
    saved: { game: SavedGame; slot: Slot },
    saves?: SavesGetter,
    computer: { opponent?: Opponent; pace?: Pace } = {},
  ): HostSession {
    const { lobby, tokens, state, stats, gameId, playedMs, turnLeftMs } = saved.game;
    const alone = computerSeat(lobby);
    if (alone !== null && computer.opponent === undefined) throw new Error('no opponent');
    const session = new HostSession(
      deps,
      {
        tokens,
        lobby: {
          ...lobby,
          status: 'started',
          pairing: { open: false },
          seats: lobby.seats.map((s) => ({
            ...s,
            state: s.isHost || s.seat === alone?.seat ? 'connected' : 'disconnected',
          })),
        },
      },
      saves,
    );
    session.engine = state;
    session.statsLog = stats;
    session.badgeLog = saved.game.badges ?? null;
    session.times = saved.game.times ?? null;
    session.gameId = gameId;
    const { log } = saved.game;
    if (log !== undefined) session.noted = { ...log, bytes: JSON.stringify(log.moves).length };
    session.playedMs = playedMs;
    session.turnClock = clockAfter(null, state, [], deps.now());
    if (session.turnClock !== null)
      session.frozenMs = Math.max(RESUME_MIN_MS, turnLeftMs ?? session.turnClock.totalMs);
    session.saver = session.newSaver(gameId, otherSlot(saved.slot));
    for (const s of lobby.seats)
      if (!s.isHost && s.seat !== alone?.seat) session.absent.add(s.seat);
    session.publishView(projectFor(state, lobby.hostSeat));
    session.publishStats(state);
    session.pausedSeats.set([...session.absent]);
    if (alone === null) session.status.set('paused');
    else {
      session.kit = computer.opponent ?? null;
      session.pace = computer.pace ?? 'normal';
      session.playingSince = deps.now();
      session.status.set('playing');
      session.seatOpponent();
      if (log !== undefined) session.opponent?.remind(log, state);
      session.opponent?.wait([]);
    }
    session.updateHealth();
    return session;
  }

  // --- lobby intents (the host's own seat) -----------------------------------------------------

  setProfile(patch: ProfilePatch): Promise<SessionResult> {
    return this.setSeatProfile('s0', patch);
  }

  setSeatProfile(seat: SeatId, patch: ProfilePatch): Promise<SessionResult> {
    return Promise.resolve(this.apply(setProfile(this.host, 's0', seat, patch), 'rejection'));
  }

  linkPlayer(seat: SeatId, playerId: SecretId): SessionResult {
    // Nobody is the computer.
    if (computerLevel(playerId) !== null) return this.refused({ code: 'CANNOT_TARGET_BOT' });
    const r = this.apply(linkPlayer(this.host, 's0', seat, playerId));
    if (!r.ok) return r;
    // The earlier games can go over now.
    for (const conn of this.conns) if (conn.seat === seat && !conn.closing) this.shareHistory(conn);
    return r;
  }

  setReady(ready: boolean): Promise<SessionResult> {
    return Promise.resolve(
      this.apply(setReady(this.host, 's0', ready, this.host.lobby.configVersion), 'rejection'),
    );
  }

  updateConfig(patch: GameConfigPatch): Promise<SessionResult> {
    if (computerSeat(this.host.lobby) !== null) {
      const rules = computerRules(patch, this.host.lobby.config);
      if (!rules.ok)
        return Promise.resolve(this.refused({ code: 'NOT_OFFERED', issues: rules.issues }));
    }
    return Promise.resolve(this.apply(updateConfig(this.host, 's0', patch)));
  }

  setPlayerCount(playerCount: GameConfig['playerCount']): Promise<SessionResult> {
    const rules = configForPlayers(this.host.lobby.config, playerCount);
    return rules === null ? this.updateConfig({ playerCount }) : this.replaceConfig(rules);
  }

  /** Replaces the rules with a preset. The player count stays unless the preset sets one. */
  applyPreset(id: PresetId): Promise<SessionResult> {
    return this.replaceConfig(withPreset(this.host.lobby.config, id));
  }

  /**
   * Plays a scenario of the Seas rules by its published rules; null goes back to the game without them. Only the
   * turn timer stays as it was.
   */
  applyScenario(id: ScenarioId | null): Promise<SessionResult> {
    const { config } = this.host.lobby;
    if (id !== null) return this.replaceConfig(seasConfig(id, config.playerCount, config));
    return this.applyPreset(config.playerCount === 2 ? 'twoPlayer' : 'standard');
  }

  private replaceConfig(c: GameConfig): Promise<SessionResult> {
    // A preset brings trading between players and the timer, which a computer game does not offer.
    const alone = computerSeat(this.host.lobby) !== null;
    return this.updateConfig({
      playerCount: c.playerCount,
      // Left out it would stay as it was.
      seas: c.seas ?? null,
      seatOrderMode: c.seatOrderMode,
      board: {
        balance: c.board.balance,
        terrainApart: c.board.terrainApart === true,
        fog: { tiles: c.board.fog?.tiles === true, numbers: c.board.fog?.numbers === true },
        ...(c.board.map === undefined
          ? { layout: c.board.layout === 'beginner' ? 'beginner' : 'random' }
          : { map: c.board.map }),
      },
      supplies: c.supplies,
      victoryTarget: c.victoryTarget,
      discardLimit: c.discardLimit,
      startingMode: c.startingMode,
      ...(c.fixedHand === undefined ? {} : { fixedHand: c.fixedHand }),
      friendlyRobber: c.friendlyRobber,
      tradeMode: alone ? 'bankOnly' : c.tradeMode,
      longestRoadMin: c.longestRoadMin,
      largestArmyMin: c.largestArmyMin,
      turnTimer: alone ? false : c.turnTimer,
      rollSeconds: c.rollSeconds,
      turnSeconds: c.turnSeconds,
      portRates: c.portRates,
      ...(c.twoPlayer === undefined ? {} : { twoPlayer: c.twoPlayer }),
    });
  }

  /** In the lobby of a computer game: the other opponent takes the seat. */
  setOpponent(level: BotLevel, botName: string): SessionResult {
    return this.apply(
      setBot(this.host, 's0', {
        name: botName,
        playerId: COMPUTER_PLAYERS[level],
        paint: COMPUTER_PAINT[level],
      }),
    );
  }

  /** How fast the computer moves; a wait that is running changes with it. */
  setPace(pace: Pace): void {
    this.pace = pace;
    this.opponent?.repace();
  }

  /**
   * Ends the wait before the computer's next move. False, and nothing happens, when the computer is not the one the
   * game is waiting for.
   */
  skipWait(): boolean {
    return this.opponent?.skip() ?? false;
  }

  /** The id of the game, as its record will have it. Null before it starts. */
  playedGame(): SecretId | null {
    return this.gameId;
  }

  kick(seat: SeatId): Promise<SessionResult> {
    return Promise.resolve(this.apply(kick(this.host, 's0', seat)));
  }

  startBlockers(): StartBlocker[] {
    return startBlockers(this.host);
  }

  start(): Promise<SessionResult> {
    if (this.status.get() === 'closed')
      return Promise.resolve({ ok: false, error: { code: 'CLOSED' } });
    const r = start(this.host, 's0', this.seed ?? this.deps.randomSeed());
    if (!r.ok) return Promise.resolve(this.refused(r.error));
    this.host = r.host;
    this.publish();
    this.status.set('starting');
    this.route(outgoingFor(r.host, r.effects));
    this.route([{ to: 'all', body: startGameMessage(r.value) }]);
    const done = confirmStarted(this.host);
    if (done.ok) {
      this.host = done.host;
      this.publish();
      this.route(outgoingFor(done.host, done.effects));
    }
    this.startPlan.set(r.value);
    this.beginGame(r.value);
    this.status.set('playing');
    this.opponent?.wait([]);
    return Promise.resolve({ ok: true });
  }

  /**
   * The app has gone to the background or has come back. Against the computer nothing moves and no time counts while
   * it is away, so that no move is missed; with people nothing changes.
   */
  setHidden(hidden: boolean): void {
    if (hidden === this.hidden) return;
    this.hidden = hidden;
    if (computerSeat(this.host.lobby) === null || this.status.get() !== 'playing') return;
    if (hidden) {
      this.playedMs = this.played();
      this.playingSince = null;
      this.opponent?.stop();
      void this.saveNow();
    } else {
      this.playingSince = this.deps.now();
      this.opponent?.wait([]);
    }
  }

  clearRejection(): void {
    this.lastRejection.set(null);
  }

  // --- pairing -----------------------------------------------------------------------------------

  /** Opens a pairing for the next free seat and returns what to show. */
  async addPlayer(
    seatHint?: SeatId,
  ): Promise<{ ok: true; handle: PairingHandle } | { ok: false; error: SessionError }> {
    if (this.status.get() !== 'lobby') return { ok: false, error: { code: 'NOT_IN_LOBBY' } };
    const opened = openPairing(this.host, 's0', seatHint);
    if (!opened.ok) return { ok: false, error: { code: 'REFUSED', reason: opened.error.code } };
    const seat = opened.value;
    this.host = opened.host;
    this.publish();
    this.route(outgoingFor(opened.host, opened.effects));
    return this.openOffer(seat, false);
  }

  /** In a paused game: starts a rejoin pairing for an offline seat (docs/04-networking/disconnection-and-reconnection.md). */
  async reconnectSeat(
    seat: SeatId,
  ): Promise<{ ok: true; handle: PairingHandle } | { ok: false; error: SessionError }> {
    if (
      this.engine === null ||
      !this.absent.has(seat) ||
      computerSeat(this.host.lobby)?.seat === seat
    )
      return { ok: false, error: { code: 'NOT_IN_LOBBY' } };
    if (this.pairing !== null) this.cancelPairing(this.pairing.conn);
    return this.openOffer(seat, true);
  }

  private async openOffer(
    seat: SeatId,
    rejoin: boolean,
  ): Promise<{ ok: true; handle: PairingHandle } | { ok: false; error: SessionError }> {
    const link = this.deps.createLink();
    const conn = this.attach(link);
    const offer = await link.createOffer({
      pairingId: this.deps.random32(),
      seatHint: Number(seat.slice(1)),
      rejoin,
    });
    if (!offer.ok) {
      this.closeConn(conn);
      this.cancelOpenPairing();
      return { ok: false, error: { code: 'REFUSED', reason: offerFailed(offer.error) } };
    }
    const text = payloadToText(offer.value);
    const started = startHostPairing(offer.value, this.deps.now());
    if (!text.ok || !started.ok) {
      this.closeConn(conn);
      this.cancelOpenPairing();
      return { ok: false, error: { code: 'REFUSED', reason: 'offer_failed' } };
    }
    const handle = new Store<PairingPhase>('offer_ready');
    const code = new Store<string | null>(null);
    const failure = new Store<string | null>(null);
    const expiry = this.deps.timers.setTimeout(() => {
      const cur = this.pairing;
      if (cur?.conn !== conn) return;
      const next = hostTick(cur.state, this.deps.now() + OFFER_TTL_MS);
      if (next.phase === 'failed') this.failPairing('EXPIRED');
    }, OFFER_TTL_MS);
    this.pairing = { seat, state: started.value, conn, link, handle, code, failure, expiry };
    return {
      ok: true,
      handle: {
        seat,
        phase: handle,
        offerText: text.value,
        confirmationCode: code,
        failure,
        report: () => link.report?.() ?? [],
        submitAnswer: (answerText) => this.submitAnswer(conn, answerText),
        cancel: () => {
          this.cancelPairing(conn);
        },
      },
    };
  }

  private async submitAnswer(conn: Conn, text: string): Promise<SessionResult> {
    const cur = this.pairing;
    if (cur?.conn !== conn) return { ok: false, error: { code: 'REFUSED', reason: 'NOT_WAITING' } };
    const parsed = payloadFromText(text);
    if (!parsed.ok) return { ok: false, error: { code: 'REFUSED', reason: 'BAD_CODE' } };
    const received = hostReceiveAnswer(cur.state, parsed.value, this.deps.now());
    if (!received.ok) {
      if (received.error === 'EXPIRED') this.failPairing('EXPIRED');
      return { ok: false, error: { code: 'REFUSED', reason: received.error } };
    }
    cur.state = received.value;
    cur.code.set(received.value.code);
    cur.handle.set('connecting');
    const accepted = await cur.link.acceptAnswer(parsed.value);
    if (!accepted.ok) {
      this.failPairing('CONNECT_FAILED');
      return { ok: false, error: { code: 'REFUSED', reason: 'CONNECT_FAILED' } };
    }
    return { ok: true };
  }

  private cancelPairing(conn: Conn): void {
    const cur = this.pairing;
    if (cur?.conn !== conn) return;
    this.endPairing('cancelled');
    this.closeConn(conn);
    this.cancelOpenPairing();
  }

  private failPairing(reason: string, closeNow = true): void {
    const cur = this.pairing;
    if (cur === null) return;
    cur.failure.set(reason);
    cur.state = hostFailed(cur.state);
    this.endPairing('failed');
    if (closeNow) this.closeConn(cur.conn);
    this.cancelOpenPairing();
  }

  private endPairing(phase: PairingPhase): void {
    const cur = this.pairing;
    if (cur === null) return;
    this.deps.timers.clearTimeout(cur.expiry);
    cur.handle.set(phase);
    this.pairing = null;
  }

  private cancelOpenPairing(): void {
    if (!this.host.lobby.pairing.open) return;
    const r = closePairing(this.host);
    if (r.ok) {
      this.host = r.host;
      this.publish();
      this.route(outgoingFor(r.host, r.effects));
    }
  }

  // --- online play (ADR-014) -----------------------------------------------------------------------

  /**
   * Lets players come through the relay with this code, now and until the session ends. Called again it opens
   * another room, or tries once more; players who came through the old one are cut off.
   */
  openRoom(own: { code: string; key: string }): void {
    const { online } = this.deps;
    if (online === undefined || this.status.get() === 'closed') return;
    if (computerSeat(this.host.lobby) !== null) return;
    this.relay?.close();
    this.relay = online.openRoom({
      ...own,
      onPlayer: (link) => {
        this.awaitHello(this.attach(link, true));
      },
      onStatus: (status) => {
        this.room.set(status);
      },
    });
  }

  /** The app is on the screen again, or the phone is online again. */
  wake(): void {
    this.relay?.wake();
  }

  /** The seat of the player who knows this secret. */
  private seatOfToken(hello: Extract<MessageBody, { t: 'HELLO' }>['d']): SeatId | null {
    if (hello.seatToken === undefined || hello.sessionId !== this.host.lobby.sessionId) return null;
    const { tokens, lobby } = this.host;
    return (
      lobby.seats.find((s) => !s.isHost && tokens[s.seat] === hello.seatToken && isOccupied(s))
        ?.seat ?? null
    );
  }

  /** A player is back before this phone noticed that the old connection was dead: it goes now. */
  private dropOldConn(conn: Conn, hello: Extract<MessageBody, { t: 'HELLO' }>['d']): void {
    const seat = this.seatOfToken(hello);
    if (seat === null) return;
    for (const old of [...this.conns]) if (old !== conn && old.seat === seat) this.dropConn(old);
    // The host may just have been making a code for them.
    if (this.pairing?.seat === seat) this.cancelPairing(this.pairing.conn);
  }

  // --- leaving -----------------------------------------------------------------------------------

  async leave(): Promise<void> {
    if (this.status.get() === 'closed') return;
    const saved = this.saveNow();
    const r = closeLobby(this.host, 's0');
    if (r.ok) this.route(outgoingFor(this.host, r.effects));
    this.shutdown({ kind: 'left' });
    await saved;
  }

  private shutdown(reason: CloseReason): void {
    if (this.heartbeat !== null) this.deps.timers.clearInterval(this.heartbeat);
    this.heartbeat = null;
    this.stopClock();
    this.opponent?.stop();
    if (this.pairing !== null) this.endPairing('cancelled');
    for (const c of [...this.conns]) this.lingerClose(c);
    const { relay } = this;
    this.relay = null;
    // After the goodbyes.
    if (relay !== null)
      this.deps.timers.setTimeout(() => {
        relay.close();
      }, GOODBYE_LINGER_MS + 50);
    this.closeReason.set(reason);
    this.status.set('closed');
  }

  // --- connections -------------------------------------------------------------------------------

  private attach(link: Transport, online = false): Conn {
    const now = this.deps.now();
    const conn: Conn = {
      link,
      online,
      seat: null,
      n: 0,
      lastSeen: now,
      windowStart: now,
      windowCount: 0,
      invalidStreak: 0,
      helloTimer: null,
      offs: [],
      closed: false,
      closing: false,
      lastResyncAt: -RESYNC_MIN_GAP_MS,
      history: null,
    };
    conn.offs.push(
      link.onMessage((text) => {
        this.onText(conn, text);
      }),
      link.onState((s) => {
        if (s === 'open' && conn.seat === null) this.awaitHello(conn);
        if (s === 'closed') this.dropConn(conn);
      }),
    );
    this.conns.add(conn);
    return conn;
  }

  private awaitHello(conn: Conn): void {
    conn.helloTimer = this.deps.timers.setTimeout(() => {
      if (conn.seat === null) this.dropConn(conn);
    }, HELLO_DEADLINE_MS);
  }

  private onText(conn: Conn, text: string): void {
    if (conn.closed || conn.closing) return;
    const now = this.deps.now();
    if (now - conn.windowStart >= 1000) {
      conn.windowStart = now;
      conn.windowCount = 0;
    }
    if (++conn.windowCount > MAX_MESSAGES_PER_SECOND) {
      this.dropConn(conn);
      return;
    }
    const decoded = decode(text, 'client');
    if (!decoded.ok) {
      if (decoded.error.kind === 'unknown_type') return; // forward compatibility: ignore
      if (decoded.error.kind === 'unsupported_version' && conn.seat === null) {
        this.refuseVersion(conn, decoded.error.version);
        return;
      }
      if (++conn.invalidStreak >= MAX_CONSECUTIVE_INVALID) this.dropConn(conn);
      return;
    }
    conn.invalidStreak = 0;
    conn.lastSeen = now;
    let body = decoded.value as MessageBody;
    // The computer's ids are its own: a phone that brings one is a guest.
    if (body.t === 'HELLO' && computerLevel(body.d.playerId) !== null) {
      const d = { ...body.d };
      delete d.playerId;
      body = { t: 'HELLO', d };
    }
    if (body.t === 'PONG' && conn.seat !== null) {
      this.applyPresence(conn.seat, 'connected', Math.max(0, now - body.d.echo));
      return;
    }
    if (body.t === 'HISTORY_HAVE' || body.t === 'HISTORY_RECORDS' || body.t === 'REPLAY') {
      conn.history?.receive(body);
      return;
    }
    const hello = conn.online && conn.seat === null && body.t === 'HELLO' ? body.d : null;
    if (hello !== null) this.dropOldConn(conn, hello);
    if (this.engine !== null && this.onGameMessage(conn, body)) return;
    // Nobody has made a code for this player, so the next free seat is reserved now.
    const reserved = hello !== null ? openPairing(this.host, 's0') : null;
    if (reserved?.ok === true) this.host = reserved.host;
    const result = handleClientMessage(this.host, conn.seat, body, {
      seatToken: this.deps.randomSecretId(),
      nowMs: now,
    });
    this.host = result.host;
    if (reserved?.ok === true && result.bindSeat === undefined) {
      const freed = closePairing(this.host);
      if (freed.ok) this.host = freed.host;
    }
    this.publish();
    if (result.bindSeat !== undefined) {
      conn.seat = result.bindSeat;
      if (conn.helloTimer !== null) this.deps.timers.clearTimeout(conn.helloTimer);
      conn.helloTimer = null;
      const cur = this.pairing;
      if (cur?.conn === conn) {
        cur.state = hostConnected(cur.state);
        this.endPairing('joined');
      }
    }
    this.route(result.out, conn);
    if (result.bindSeat !== undefined) this.shareHistory(conn);
    if (result.close === true) this.lingerClose(conn);
    this.updateHealth();
  }

  /**
   * A phone with another version of the app cannot read this host's messages, so it is told in its own version
   * (REJECT has been the same since version 1). Without this it would only see that nothing happened.
   */
  private refuseVersion(conn: Conn, version: number): void {
    const text = encode({
      ...envelope({ t: 'REJECT', d: { reason: 'VERSION_MISMATCH' } }, ++conn.n),
      v: version,
    });
    if (text.ok) conn.link.send(text.value);
    this.lingerClose(conn);
  }

  /** Brings the finished games of this phone and a player who has just taken a seat together (D-081). */
  private shareHistory(conn: Conn): void {
    const id = (seat: SeatId | null) =>
      this.host.lobby.seats.find((s) => s.seat === seat)?.playerId;
    conn.history?.stop();
    conn.history = startExchange(this.deps, id(this.host.lobby.hostSeat), id(conn.seat), (body) => {
      this.send(conn, body);
    });
  }

  /** The connection is gone or must go: free the seat (lobby), tell the others, stop the pairing. */
  private dropConn(conn: Conn): void {
    if (conn.closed) return;
    const seat = conn.seat;
    this.closeConn(conn);
    if (seat !== null && this.engine !== null) {
      this.markAbsent(seat);
    } else if (seat !== null) {
      const r = leave(this.host, seat);
      if (r.ok) {
        this.host = r.host;
        this.publish();
        this.route(outgoingFor(r.host, r.effects));
        if (r.effects.some((e) => e.kind === 'start_cancelled')) this.status.set('lobby');
      }
    } else if (this.pairing?.conn === conn) {
      this.failPairing('CONNECT_FAILED');
    }
    this.updateHealth();
  }

  private closeConn(conn: Conn): void {
    if (conn.closed) return;
    conn.closed = true;
    conn.history?.stop();
    if (this.pairing?.conn === conn)
      this.failPairing(this.pairing.link.unheard?.() === true ? 'UNHEARD' : 'CONNECT_FAILED');
    if (conn.helloTimer !== null) this.deps.timers.clearTimeout(conn.helloTimer);
    for (const off of conn.offs) off();
    conn.link.close();
    this.conns.delete(conn);
  }

  /** Sends messages. A goodbye closes its connection after it is sent. */
  private route(out: readonly Outgoing[], sender?: Conn): void {
    for (const o of out) {
      const targets =
        o.to === 'sender'
          ? sender === undefined
            ? []
            : [sender]
          : o.to === 'all'
            ? [...this.conns].filter((c) => c.seat !== null && c.seat !== o.except)
            : [...this.conns].filter((c) => c.seat === o.to);
      for (const c of targets) this.send(c, o.body);
      if (o.body.t === 'GOODBYE' && o.to !== 'sender' && o.to !== 'all') {
        for (const c of targets) this.lingerClose(c);
      }
    }
  }

  /**
   * After a goodbye the link is closed a moment later, so the message has time to leave (closing a
   * data channel right after `send` may drop what is still queued).
   */
  private lingerClose(conn: Conn): void {
    if (conn.closed || conn.closing) return;
    conn.closing = true;
    conn.history?.stop();
    conn.seat = null;
    if (this.pairing?.conn === conn) this.failPairing('REJECTED', false);
    this.deps.timers.setTimeout(() => {
      this.closeConn(conn);
    }, GOODBYE_LINGER_MS);
  }

  private send(conn: Conn, body: MessageBody): void {
    if (conn.closed) return;
    const text = encode(envelope(body, ++conn.n));
    if (text.ok) conn.link.send(text.value);
  }

  // --- heartbeat and presence ----------------------------------------------------------------

  private beat(): void {
    const now = this.deps.now();
    for (const conn of [...this.conns]) {
      if (conn.seat === null || conn.closed) continue;
      const silent = now - conn.lastSeen;
      if (silent > PRESENCE_OFFLINE_MS) {
        this.dropConn(conn);
        continue;
      }
      this.applyPresence(conn.seat, silent > PRESENCE_UNSTABLE_MS ? 'unstable' : 'connected');
      this.send(conn, { t: 'PING', d: { t: now } });
    }
  }

  private applyPresence(seat: SeatId, state: 'connected' | 'unstable', latencyMs?: number): void {
    const current = this.host.lobby.seats.find((s) => s.seat === seat);
    if (current === undefined || !isOccupied(current)) return;
    if (current.state === state && latencyMs === undefined) return;
    const r = setPresence(this.host, seat, state, latencyMs);
    if (!r.ok) return;
    const changed = current.state !== state;
    this.host = r.host;
    this.publish();
    // Latency alone is not worth a broadcast; a state change is.
    if (changed) this.route(outgoingFor(r.host, r.effects));
    this.updateHealth();
  }

  private updateHealth(): void {
    const seats = this.host.lobby.seats;
    this.connection.set(
      this.absent.size > 0 ||
        seats.some((s) => s.state === 'unstable' || s.state === 'disconnected')
        ? 'unstable'
        : 'ok',
    );
  }

  // --- the game ----------------------------------------------------------------------------------

  private beginGame(plan: StartPlan): void {
    const players: SeatSetup[] = plan.seatOrder.map((id, i) => {
      const s = this.host.lobby.seats.find((x) => x.seat === id);
      return {
        id,
        name: s?.name ?? id,
        colour: s?.colour ?? (['c1', 'c2', 'c3', 'c4'] as const)[i] ?? 'c1',
      };
    });
    const engine = createGame(plan.config, plan.seed, players);
    this.engine = engine;
    this.statsLog = startStats(engine);
    // Badges are for the game without expansions: they have rules and measures of their own (D-132).
    this.badgeLog = plan.config.seas === undefined ? startBadgeLog(engine) : null;
    this.times = startTimes(engine);
    this.noted = { players, moves: [], bytes: 0 };
    this.playingSince = this.hidden && this.kit !== null ? null : this.deps.now();
    this.gameId = this.deps.randomSecretId();
    this.saver = this.newSaver(this.gameId, 'A');
    this.saver.changed();
    this.publishView(projectFor(engine, this.host.lobby.hostSeat));
    for (const c of this.conns) if (c.seat !== null) this.sendSnapshot(c, c.seat);
    this.publishStats(engine);
    this.moveClock(engine, []);
    this.seatOpponent();
    this.opponent?.begin(engine);
  }

  // --- the computer opponent (ADR-012) -------------------------------------------------------------

  private seatOpponent(): void {
    const found = computerSeat(this.host.lobby);
    if (found === null || this.kit === null) return;
    this.opponent = new this.kit.Seat({
      module: this.kit.module,
      level: found.level,
      seat: found.seat,
      person: this.host.lobby.hostSeat,
      deps: this.deps,
      state: () => (this.status.get() === 'playing' && !this.hidden ? this.engine : null),
      pace: () => this.pace,
      play: (action) => this.runAction(found.seat, action).ok,
    });
  }

  act(action: Action): Promise<ActionOutcome> {
    return Promise.resolve(this.runAction(this.host.lobby.hostSeat, action));
  }

  private runAction(seat: SeatId, action: unknown): ActionOutcome {
    const engine = this.engine;
    const status = this.status.get();
    if (engine === null || (status !== 'playing' && status !== 'paused' && status !== 'ended'))
      return { ok: false, reason: 'NOT_PLAYING' };
    if (status === 'paused') return { ok: false, reason: 'GAME_PAUSED' };
    const r = applyAction(engine, action, seat);
    if (!r.ok) return { ok: false, reason: r.error };
    this.engine = r.state;
    if (this.times !== null) this.times = timesAfter(this.times, engine, r.state, this.played());
    this.note(seat, action);
    this.afterAction(r.state, r.events);
    return { ok: true, version: r.state.stateVersion };
  }

  /** Notes an accepted action as plain data. A list that grows beyond all reason costs the replay, never the game. */
  private note(seat: SeatId, action: unknown): void {
    const log = this.noted;
    if (log === null) return;
    const move = moveSchema.safeParse([seat, action]);
    if (move.success) log.bytes += JSON.stringify(move.data).length + 1;
    if (!move.success || log.moves.length >= MAX_MOVES || log.bytes > MAX_LOG_BYTES)
      this.noted = null;
    else log.moves.push(move.data);
  }

  /** Tells every seat what it may see of the new state, then ends the game if someone won. */
  private afterAction(state: GameState, events: readonly GameEvent[]): void {
    const hostSeat = this.host.lobby.hostSeat;
    if (this.statsLog !== null) this.statsLog = recordStats(this.statsLog, state, events);
    if (this.badgeLog !== null) this.badgeLog = recordBadges(this.badgeLog, state, events);
    this.robberHover.set(null);
    this.publishView(projectFor(state, hostSeat));
    this.appendEvents(events.flatMap((e) => projectEventFor(e, hostSeat) ?? []));
    for (const c of this.conns) {
      const seat = c.seat;
      if (seat === null || c.closed) continue;
      const view = projectFor(state, seat);
      this.send(c, {
        t: 'STATE_UPDATE',
        d: {
          version: state.stateVersion,
          dyn: splitView(view).dyn,
          events: events.flatMap((e) => projectEventFor(e, seat) ?? []),
          viewHash: hashView(view),
        },
      });
    }
    this.publishStats(state);
    this.opponent?.notice(state, events);
    if (state.winner !== null) this.endGame(state);
    this.moveClock(state, events);
    this.saver?.changed();
    if (state.winner !== null) this.opponent?.stop();
    else if (!this.hidden) this.opponent?.wait(events);
  }

  // --- saving (D-082) ------------------------------------------------------------------------------

  /**
   * Writes the game now instead of a moment later: before a pause, on leaving, and when the app may be about to be
   * closed. Resolves when it is written, or could not be; it never fails.
   */
  saveNow(): Promise<void> {
    // The time that is left has changed even when nothing else has.
    if (this.status.get() === 'playing') this.saver?.changed();
    return this.saver?.flush() ?? Promise.resolve();
  }

  private newSaver(gameId: SecretId, slot: Slot): GameSaver {
    return new GameSaver({
      gameId,
      slot,
      saves: this.saves,
      game: () => this.savedGame(gameId),
      timers: this.deps.timers,
      now: () => this.deps.now(),
      wallClock: () => this.deps.wallClock(),
    });
  }

  private savedGame(gameId: SecretId): SavedGame {
    if (this.engine === null || this.statsLog === null) throw new Error('no game');
    const left =
      this.turnClock === null
        ? null
        : (this.frozenMs ?? Math.max(0, this.turnClock.endsAt - this.deps.now()));
    return {
      formatVersion: SAVE_FORMAT_VERSION,
      rulesVersion: RULES_VERSION,
      appVersion: this.deps.appVersion,
      gameId,
      lobby: this.host.lobby,
      tokens: this.host.tokens,
      state: this.engine,
      stats: this.statsLog,
      ...(this.badgeLog === null ? {} : { badges: this.badgeLog }),
      ...(this.times === null ? {} : { times: this.times }),
      ...(this.noted === null
        ? {}
        : { log: { players: this.noted.players, moves: this.noted.moves } }),
      playedMs: Math.round(this.played()),
      turnLeftMs: left === null ? null : Math.round(left),
    };
  }

  private played(): number {
    const running = this.playingSince === null ? 0 : this.deps.now() - this.playingSince;
    return this.playedMs + Math.max(0, running);
  }

  // --- the turn timer ----------------------------------------------------------------------------

  private moveClock(state: GameState, events: readonly GameEvent[]): void {
    const next = clockAfter(this.turnClock, state, events, this.deps.now());
    if (next === this.turnClock) return;
    this.turnClock = next;
    if (!this.forcing) this.runClock();
  }

  private stopClock(): void {
    if (this.clockTimer !== null) this.deps.timers.clearTimeout(this.clockTimer);
    this.clockTimer = null;
    this.clock.set(null);
  }

  /** Lets the clock run from where it stands, and tells everybody. */
  private runClock(): void {
    this.stopClock();
    const clock = this.turnClock;
    if (clock !== null) {
      this.clock.set({ endsAt: clock.endsAt, totalMs: clock.totalMs });
      this.clockTimer = this.deps.timers.setTimeout(
        () => {
          this.timeUp();
        },
        Math.max(0, clock.endsAt - this.deps.now()),
      );
    }
    for (const c of this.conns) if (c.seat !== null) this.sendClock(c);
  }

  private sendClock(conn: Conn): void {
    const clock = this.clock.get();
    const leftMs = clock === null ? null : Math.max(0, Math.round(clock.endsAt - this.deps.now()));
    this.send(conn, { t: 'CLOCK', d: { leftMs, totalMs: clock?.totalMs ?? 0 } });
  }

  /** Time is up: rolls, or finishes the turn, with the same actions the player would have used. */
  private timeUp(): void {
    this.clockTimer = null;
    const key = this.turnClock?.key;
    this.forcing = true;
    const late = new Set<SeatId>();
    for (let i = 0; i < MAX_FORCED_STEPS; i += 1) {
      if (this.engine === null || this.turnClock === null || this.turnClock.key !== key) break;
      const step = forcedAction(this.engine, () => this.deps.random32());
      if (step === null) break;
      // Before the action: it can end the game, and with it the count.
      if (this.badgeLog !== null && !late.has(step.seat))
        this.badgeLog = noteTimeout(this.badgeLog, step.seat);
      late.add(step.seat);
      if (!this.runAction(step.seat, step.action).ok) break;
    }
    this.forcing = false;
    // Should there ever be nothing to do for the player, the time starts again instead of ending at once for ever.
    if (this.turnClock !== null && this.turnClock.key === key)
      this.turnClock = { ...this.turnClock, endsAt: this.deps.now() + this.turnClock.totalMs };
    this.runClock();
  }

  /** While somebody is away the time stands still. */
  private freezeClock(): void {
    if (this.turnClock !== null && this.frozenMs === null)
      this.frozenMs = Math.max(RESUME_MIN_MS, this.turnClock.endsAt - this.deps.now());
    this.stopClock();
  }

  private thawClock(): void {
    if (this.turnClock !== null && this.frozenMs !== null)
      this.turnClock = {
        ...this.turnClock,
        endsAt: this.deps.now() + Math.min(this.turnClock.totalMs, this.frozenMs),
      };
    this.frozenMs = null;
    this.runClock();
  }

  /** Somebody has won: everybody gets the same totals, once. */
  private endGame(state: GameState): void {
    if (this.summary.get() === null && this.statsLog !== null && this.gameId !== null) {
      const stats = finishStats(this.statsLog, state);
      const durationMs = Math.round(this.played());
      const playerIds: Partial<Record<SeatId, SecretId>> = {};
      const paints: Partial<Record<SeatId, string>> = {};
      for (const s of this.host.lobby.seats) {
        if (s.playerId !== undefined) playerIds[s.seat] = s.playerId;
        if (s.paint !== undefined) paints[s.seat] = s.paint;
      }
      const record = makeRecord({
        gameId: this.gameId,
        finishedAt: this.deps.wallClock(),
        durationMs,
        state,
        stats,
        playerIds,
        paints,
        ...(this.badgeLog === null
          ? {}
          : { badges: finishBadges(this.badgeLog, state, stats, this.badgeFacts(state)) }),
      });
      this.summary.set({ stats, durationMs, times: this.times?.seats ?? null, record });
      for (const c of this.conns) if (c.seat !== null && !c.closed) this.sendSummary(c);
      this.passOnReplay(state, this.gameId, record);
    }
    this.status.set('ended');
    void this.saver?.discard();
  }

  /** What only the host knows about a game: who hosted it, and whether they drew its map. */
  private badgeFacts(state: GameState): { host: SeatId; ownMap: boolean } {
    const { map } = state.config.board;
    return {
      host: this.host.lobby.hostSeat,
      ownMap: map !== undefined && this.deps.drewMap?.(map.id) === true,
    };
  }

  /** Passes on that somebody has earned a badge, to everybody but them. Once per player: it is only for show. */
  private passOnBadge(seat: SeatId, badge: ShownBadge): void {
    if (this.status.get() !== 'ended' || this.badgeTold.has(seat)) return;
    this.badgeTold.add(seat);
    const news = { seat, badge };
    if (seat !== this.host.lobby.hostSeat) this.badgeNews.set(news);
    for (const c of this.conns)
      if (c.seat !== null && c.seat !== seat && !c.closed)
        this.send(c, { t: 'BADGE_NEWS', d: news });
  }

  tellBadge(badge: ShownBadge): void {
    this.passOnBadge(this.host.lobby.hostSeat, badge);
  }

  /**
   * Passes an emote or a badge on to everybody but the player (D-117). Too soon after the last one it is dropped, and
   * nobody is told. Whether a badge was earned cannot be known here: the games behind it may never have been on
   * this phone. The app offers only those on the player's own shelf.
   */
  private passOnEmote(seat: SeatId, emote: Emote, gapMs: number): boolean {
    const now = this.deps.now();
    if (!inGame(this.status.get()) || now - (this.emoteAt.get(seat) ?? -Infinity) < gapMs)
      return false;
    this.emoteAt.set(seat, now);
    const news = { seat, emote };
    if (seat !== this.host.lobby.hostSeat) this.emoteNews.set(news);
    for (const c of this.conns)
      if (c.seat !== null && c.seat !== seat && !c.closed)
        this.send(c, { t: 'EMOTE_NEWS', d: news });
    return true;
  }

  hoverRobber(hex: HexId | null): void {
    this.passOnHover(this.host.lobby.hostSeat, hex);
  }

  /** Shows the others where a player holds the robber or the pirate (D-130): only who has to move it, and only where it may go. */
  private passOnHover(seat: SeatId, hex: HexId | null): void {
    const state = this.engine;
    if (state === null || this.status.get() !== 'playing' || !holdsRobber(state, seat)) return;
    if (hex !== null && !legalRobberHexes(state, seat).includes(hex)) {
      // A tile of the sea is the pirate's.
      if (!legalPirateHexes(factsOf(state), seat).includes(hex)) return;
    }
    if (seat !== this.host.lobby.hostSeat)
      this.robberHover.set(hex === null ? null : { seat, hex });
    for (const c of this.conns)
      if (c.seat !== null && c.seat !== seat && !c.closed)
        this.send(c, { t: 'ROBBER_HOVER_NEWS', d: { seat, hex } });
  }

  sendEmote(emote: Emote): boolean {
    return this.passOnEmote(this.host.lobby.hostSeat, emote, EMOTE_GAP_MS);
  }

  /**
   * Keeps the finished game's moves and sends them to everybody (D-096). All parts go at once: they are in the data
   * channel's buffer (which holds megabytes, and a game is a fraction of one) before the host can tap away, ahead of
   * any goodbye. Phones do not limit what the host sends. Who misses it gets it at the next meeting.
   */
  private passOnReplay(state: GameState, gameId: SecretId, record: GameRecord): void {
    if (this.noted === null) return;
    const { players, moves } = this.noted;
    const log = {
      rulesVersion: RULES_VERSION,
      setup: { config: state.config, seed: state.seed, players },
      moves,
    };
    const parts = replayMessages(gameId, log);
    for (const c of this.conns)
      if (c.seat !== null && !c.closed) for (const part of parts) this.send(c, part);
    this.deps.replays?.add(log, record).catch(() => undefined);
  }

  private sendSummary(conn: Conn): void {
    const summary = this.summary.get();
    if (summary !== null) this.send(conn, { t: 'GAME_SUMMARY', d: summary });
  }

  /** Tells everybody the public totals, if they have changed. Call it after the state has gone out. */
  private publishStats(state: GameState): void {
    if (this.statsLog === null) return;
    const next = liveStats(this.statsLog, state.turn.turnNumber);
    if (JSON.stringify(next) === JSON.stringify(this.stats.get())) return;
    this.stats.set(next);
    for (const c of this.conns) if (c.seat !== null && !c.closed) this.sendStats(c);
  }

  private sendStats(conn: Conn): void {
    const stats = this.stats.get();
    if (stats !== null) this.send(conn, { t: 'GAME_STATS', d: stats });
  }

  private publishView(view: GameView): void {
    this.game.set(view);
    this.hints.set(hintsFromView(view));
  }

  private appendEvents(more: readonly GameEvent[]): void {
    this.events.set([...this.events.get(), ...more].slice(-MAX_EVENT_LOG));
  }

  private sendSnapshot(conn: Conn, seat: SeatId): void {
    if (this.engine === null) return;
    this.send(conn, {
      t: 'STATE',
      d: { version: this.engine.stateVersion, view: projectFor(this.engine, seat) },
    });
  }

  /** Game messages from a bound or rejoining connection. Returns false to fall through to the lobby handler. */
  private onGameMessage(conn: Conn, body: MessageBody): boolean {
    if (conn.seat === null) return body.t === 'HELLO' ? this.onRejoinHello(conn, body.d) : false;
    const seat = conn.seat;
    switch (body.t) {
      case 'ACTION': {
        const known = this.answered.get(seat)?.get(body.d.actionId);
        const outcome = known ?? this.runAction(seat, body.d.action);
        if (known === undefined) this.remember(seat, body.d.actionId, outcome);
        const version = this.engine?.stateVersion ?? 0;
        this.send(
          conn,
          outcome.ok
            ? { t: 'ACTION_ACK', d: { actionId: body.d.actionId, version: outcome.version } }
            : {
                t: 'ACTION_REJECT',
                d: {
                  actionId: body.d.actionId,
                  reason:
                    outcome.reason === 'TIMEOUT' || outcome.reason === 'CLOSED'
                      ? 'NOT_PLAYING'
                      : outcome.reason,
                  version,
                },
              },
        );
        return true;
      }
      case 'RESYNC_REQUEST': {
        const now = this.deps.now();
        if (now - conn.lastResyncAt >= RESYNC_MIN_GAP_MS) {
          conn.lastResyncAt = now;
          this.sendSnapshot(conn, seat);
          this.sendStats(conn);
          this.sendSummary(conn);
          this.sendClock(conn);
        }
        return true;
      }
      case 'BADGE_EARNED':
        this.passOnBadge(seat, body.d.badge);
        return true;
      case 'EMOTE':
        this.passOnEmote(seat, body.d.emote, EMOTE_GAP_MS - EMOTE_GAP_SLACK_MS);
        return true;
      case 'ROBBER_HOVER':
        this.passOnHover(seat, body.d.hex);
        return true;
      case 'GOODBYE':
        this.dropConn(conn);
        return true;
      default:
        return false;
    }
  }

  private remember(seat: SeatId, actionId: string, outcome: ActionOutcome): void {
    const seen = this.answered.get(seat) ?? new Map<string, ActionOutcome>();
    seen.set(actionId, outcome);
    if (seen.size > MAX_REMEMBERED_ACTIONS) {
      const oldest = seen.keys().next().value;
      if (oldest !== undefined) seen.delete(oldest);
    }
    this.answered.set(seat, seen);
  }

  /**
   * A returning client says HELLO on a rejoin pairing. Its seat token proves whose seat it is. For a phone that has
   * none any more the host decides, who has opened this code for one seat and scanned that phone (D-083). Refused are
   * a wrong token, and a player who has another seat in this game.
   */
  private onRejoinHello(conn: Conn, hello: Extract<MessageBody, { t: 'HELLO' }>['d']): boolean {
    const pairing = this.pairing?.conn === conn ? this.pairing : null;
    const seat = conn.online ? this.seatOfToken(hello) : (pairing?.seat ?? null);
    // Online nobody has opened a code for this seat, so without its token it is a stranger's: refused as in the lobby.
    if (seat === null || this.engine === null) return false;
    const refuse = (reason: RejectCode): true => {
      this.send(conn, { t: 'REJECT', d: { reason } });
      this.lingerClose(conn);
      return true;
    };
    if (!isCompatible(PROTOCOL_VERSION, hello.protocolVersion)) return refuse('VERSION_MISMATCH');
    if (hello.rulesVersion !== RULES_VERSION) return refuse('RULES_MISMATCH');
    const forgot = hello.seatToken === undefined;
    if (hello.sessionId !== this.host.lobby.sessionId && !(forgot && hello.sessionId === undefined))
      return refuse('SESSION_MISMATCH');
    const token = this.host.tokens[seat];
    const elsewhere =
      hello.playerId !== undefined &&
      this.host.lobby.seats.some((s) => s.seat !== seat && s.playerId === hello.playerId);
    const known = forgot ? !elsewhere : hello.seatToken === token;
    if (!this.absent.has(seat) || token === undefined || !known) return refuse('BAD_TOKEN');
    conn.seat = seat;
    if (conn.helloTimer !== null) this.deps.timers.clearTimeout(conn.helloTimer);
    conn.helloTimer = null;
    if (pairing !== null) {
      pairing.state = hostConnected(pairing.state);
      this.endPairing('joined');
    }
    this.absent.delete(seat);
    this.send(conn, {
      t: 'WELCOME',
      d: {
        sessionId: this.host.lobby.sessionId,
        seat,
        seatToken: token,
        snapshot: projectFor(this.engine, seat),
      },
    });
    this.applyPresence(seat, 'connected');
    // The snapshot does not say who is who.
    this.send(conn, { t: 'LOBBY_UPDATE', d: { lobby: this.host.lobby } });
    this.sendStats(conn);
    this.syncPause(conn);
    this.shareHistory(conn);
    this.updateHealth();
    return true;
  }

  /** A seat's connection is gone in a running game: pause until it rejoins. */
  private markAbsent(seat: SeatId): void {
    if (this.status.get() === 'ended' || seat === this.host.lobby.hostSeat) return;
    this.absent.add(seat);
    this.syncPause();
    this.updateHealth();
  }

  /** Brings status and clients in line with who is absent. `rejoined` is told the current state too. */
  private syncPause(rejoined?: Conn): void {
    const seats = [...this.absent];
    this.pausedSeats.set(seats);
    if (this.status.get() === 'ended') return;
    if (seats.length > 0) {
      void this.saveNow();
      this.playedMs = this.played();
      this.playingSince = null;
      this.status.set('paused');
      this.freezeClock();
      this.route([{ to: 'all', body: { t: 'PAUSE', d: { reason: 'seat_offline', seats } } }]);
    } else if (this.status.get() === 'paused') {
      this.playingSince = this.deps.now();
      this.status.set('playing');
      this.route([{ to: 'all', body: { t: 'RESUME', d: { reason: 'seat_back' } } }]);
      this.thawClock();
    } else if (rejoined !== undefined) {
      this.send(rejoined, { t: 'RESUME', d: { reason: 'seat_back' } });
      this.sendClock(rejoined);
    }
  }

  // --- shared ------------------------------------------------------------------------------------

  private publish(): void {
    this.lobby.set(this.host.lobby);
  }

  private apply(r: LobbyResult<unknown>, rejection?: 'rejection'): SessionResult {
    if (!r.ok) return this.refused(r.error, rejection !== undefined);
    this.host = r.host;
    this.publish();
    this.route(outgoingFor(r.host, r.effects));
    this.updateHealth();
    return { ok: true };
  }

  private refused(
    error: {
      code: string;
      issues?: { path: string; message: string }[];
      blockers?: StartBlocker[];
    },
    setRejection = false,
  ): SessionResult {
    if (setRejection) this.lastRejection.set(toRejection(error.code));
    return {
      ok: false,
      error: {
        code: 'REFUSED',
        reason: error.code,
        ...(error.blockers === undefined ? {} : { blockers: error.blockers }),
        ...(error.issues === undefined ? {} : { issues: error.issues }),
      },
    };
  }
}

/** Names what went wrong, so a failure on a real device can be reported from the screen. */
function offerFailed(error: unknown): string {
  const e = (error ?? {}) as { kind?: unknown; reason?: unknown; detail?: unknown };
  const parts = [e.kind, e.reason ?? e.detail].filter((x) => typeof x === 'string');
  return ['offer_failed', ...parts].join(', ');
}

function toRejection(code: string): LobbyRejectCode {
  switch (code) {
    case 'NOT_OPEN':
    case 'BAD_NAME':
    case 'COLOUR_TAKEN':
    case 'STALE_CONFIG':
      return code;
    case 'NOT_OWNER':
    case 'NOT_HOST':
      return 'NOT_ALLOWED';
    default:
      return 'NOT_IN_LOBBY';
  }
}
