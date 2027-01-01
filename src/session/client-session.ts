import {
  RULES_VERSION,
  hashView,
  hintsFromView,
  mergeView,
  splitView,
  type Action,
  type GameEvent,
  type GameHints,
  type GameStatics,
  type GameView,
  type HexId,
  type LiveStats,
  type SecretId,
  type SeatId,
} from '../engine';
import {
  ACTION_RESPONSE_DEADLINE_MS,
  EMOTE_GAP_MS,
  HEARTBEAT_MS,
  HELLO_DEADLINE_MS,
  PRESENCE_OFFLINE_MS,
  PRESENCE_UNSTABLE_MS,
  PROTOCOL_VERSION,
  decode,
  encode,
  envelope,
  payloadFromText,
  payloadToText,
  type Emote,
  type GoodbyeReason,
  type LobbyRejectCode,
  type LobbyState,
  type MessageBody,
  type ShownBadge,
  type StartPlan,
} from '../protocol';
import {
  clientAnswerReady,
  clientReceiveOffer,
  retryDelay,
  type RelayProblem,
  type Transport,
} from '../transport';
import type { SessionDeps } from './deps';
import { startExchange, type HistoryExchange } from './history-exchange';
import { holdsRobber, inGame } from './in-game';
import { Store } from './observable';
import { ReplayInbox } from './replay-exchange';
import type {
  ActionOutcome,
  BadgeNews,
  EmoteNews,
  RobberHover,
  CloseReason,
  ConnectionHealth,
  GameSession,
  GameSummary,
  ProfilePatch,
  SessionError,
  SessionResult,
  SessionStatus,
  TurnClock,
} from './session';

export interface JoinOptions {
  /** The host's OFFER as scanned or pasted text. */
  offerText: string;
  /** The name to join with (the host may add a number to keep names unique). */
  name: string;
  /** This player's own id (D-081). */
  playerId?: SecretId;
  /** The colour this player would like (D-090). */
  paint?: string;
  /** The badges to show beside the name (D-111). */
  badges?: ShownBadge[];
  /** Set to take back a seat in a running game (see `ClientSession.rejoinRecord`). */
  rejoin?: { sessionId: string; seatToken: SecretId };
}

/** The same, for a room on the internet (ADR-014). */
export interface JoinRoomOptions extends Omit<JoinOptions, 'offerText'> {
  code: string;
}

/** A link of either kind: a paired one can report, one through the relay knows what went wrong. */
type Link = Transport & {
  report?(): string[];
  unheard?(): boolean;
  probe?(): void;
  readonly problem?: RelayProblem | null;
};

/** After this long away the phone stops trying by itself. The seat can still be taken back. */
const GIVE_UP_MS = 30 * 60_000;
/**
 * How often a room is tried before a player who is joining is told that it does not work. A phone that has just been
 * unlocked often needs a moment to find its network, and a host who dropped out is back a little later.
 */
const JOIN_ATTEMPTS = 4;
const RESYNC_MIN_GAP_MS = 2_000;
const MAX_EVENT_LOG = 200;

/**
 * A joining device. It holds no game rules: it renders what the host sends and sends intents back.
 * The seat is whatever the host's WELCOME says; the client never names a seat in a request.
 */
export class ClientSession implements GameSession {
  readonly role = 'client' as const;
  readonly status = new Store<SessionStatus>('joining');
  readonly lobby = new Store<LobbyState | null>(null);
  readonly mySeat = new Store<SeatId | null>(null);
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
  private lastEmoteAt = -Infinity;
  readonly robberHover = new Store<RobberHover | null>(null);
  /** What the connection did, for the screen that says it failed. */
  connectionReport(): string[] {
    return [...this.earlier, ...(this.link.report?.() ?? [])];
  }

  /** The text of the ANSWER to show to the host (a QR or to copy). */
  answerText = '';
  /** The two-digit code that must match the host's screen. */
  confirmationCode = '';

  private n = 0;
  private lastSeen: number;
  private seatToken: SecretId | null = null;
  private sessionId: string | null = null;
  private helloTimer: unknown = null;
  private watchdog: unknown = null;
  private offs: (() => void)[] = [];
  /** Online: when the link was lost, and the attempts to come back since then. Null while connected. */
  private away: { since: number; attempt: number; timer: unknown } | null = null;
  /** Online, before there is a seat: the attempts so far, and the wait for the next one. */
  private joinAttempts = 1;
  private joinTimer: unknown = null;
  private readonly earlier: string[] = [];
  private statics: GameStatics | null = null;
  private version = -1;
  private lastResyncAt = -RESYNC_MIN_GAP_MS;
  private history: HistoryExchange | null = null;
  /** The id the exchange runs under: the host can give this seat another (D-083). */
  private sharedAs: SecretId | undefined;
  /** The moves of the game that has just ended. */
  private readonly inbox = new ReplayInbox();
  private replayTaken = false;
  private readonly pending = new Map<
    string,
    { resolve: (outcome: ActionOutcome) => void; timer: unknown }
  >();

  private constructor(
    private readonly deps: SessionDeps,
    private link: Link,
    private readonly name: string,
    private rejoin: JoinOptions['rejoin'],
    private readonly playerId: SecretId | undefined,
    private readonly paint: string | undefined,
    private readonly badges: ShownBadge[] | undefined,
    /** The room this player came through, and how to connect to it again. Null after a pairing. */
    private readonly room: { code: string; connect: () => Link } | null = null,
  ) {
    this.lastSeen = deps.now();
  }

  /**
   * Starts joining from the host's scanned OFFER. Returns the ANSWER text to show the host; the
   * session then connects, says HELLO and waits for WELCOME.
   */
  static async join(
    deps: SessionDeps,
    options: JoinOptions,
  ): Promise<{ ok: true; session: ClientSession } | { ok: false; error: SessionError }> {
    const parsed = payloadFromText(options.offerText);
    if (!parsed.ok) return { ok: false, error: { code: 'REFUSED', reason: 'BAD_CODE' } };
    const offer = clientReceiveOffer(parsed.value);
    if (!offer.ok) return { ok: false, error: { code: 'REFUSED', reason: offer.error } };
    const link = deps.createLink();
    const session = new ClientSession(
      deps,
      link,
      options.name,
      options.rejoin,
      options.playerId,
      options.paint,
      options.badges,
    );
    session.watch();
    const answer = await link.acceptOffer(offer.value);
    if (!answer.ok) {
      session.finish({ kind: 'bad_pairing', detail: 'answer_failed' });
      return { ok: false, error: { code: 'REFUSED', reason: 'ANSWER_FAILED' } };
    }
    const ready = clientAnswerReady(offer.value, answer.value);
    const text = payloadToText(answer.value);
    if (!ready.ok || !text.ok || ready.value.phase !== 'answer_ready') {
      session.finish({ kind: 'bad_pairing', detail: 'answer_invalid' });
      return { ok: false, error: { code: 'REFUSED', reason: 'ANSWER_FAILED' } };
    }
    session.answerText = text.value;
    session.confirmationCode = ready.value.code;
    return { ok: true, session };
  }

  /** Joins the host of a room on the internet. There is nothing to show to the host: it connects by itself. */
  static joinRoom(
    deps: SessionDeps,
    options: JoinRoomOptions,
  ): { ok: true; session: ClientSession } | { ok: false; error: SessionError } {
    const { online } = deps;
    if (online === undefined) return { ok: false, error: { code: 'REFUSED', reason: 'NO_ONLINE' } };
    const { code } = options;
    const connect = () => online.joinRoom(code);
    const session = new ClientSession(
      deps,
      connect(),
      options.name,
      options.rejoin,
      options.playerId,
      options.paint,
      options.badges,
      { code, connect },
    );
    session.watch();
    return { ok: true, session };
  }

  /** The code of the room this player came through. Null for a player who scanned a code. */
  get roomCode(): string | null {
    return this.room?.code ?? null;
  }

  /** The app is on the screen again, or the phone is online again: no more waiting. */
  wake(): void {
    if (this.away !== null) {
      if (this.away.timer !== null) this.tryAgain();
    } else if (this.joinTimer !== null) this.joinAgain();
    else {
      this.checkHost();
      this.link.probe?.();
    }
  }

  /** What the app stores to rejoin later (in-game reconnect, S1-M7). Null until WELCOME. */
  get rejoinRecord(): { sessionId: string; seat: SeatId; seatToken: SecretId } | null {
    const seat = this.mySeat.get();
    if (this.seatToken === null || this.sessionId === null || seat === null) return null;
    return { sessionId: this.sessionId, seat, seatToken: this.seatToken };
  }

  // --- intents -----------------------------------------------------------------------------------

  setProfile(patch: ProfilePatch): Promise<SessionResult> {
    return Promise.resolve(this.request({ t: 'SET_PROFILE', d: { ...patch } }));
  }

  tellBadge(badge: ShownBadge): void {
    if (this.status.get() === 'ended') this.sendBody({ t: 'BADGE_EARNED', d: { badge } });
  }

  sendEmote(emote: Emote): boolean {
    const now = this.deps.now();
    if (!inGame(this.status.get()) || now - this.lastEmoteAt < EMOTE_GAP_MS) return false;
    if (!this.sendBody({ t: 'EMOTE', d: { emote } })) return false;
    this.lastEmoteAt = now;
    return true;
  }

  hoverRobber(hex: HexId | null): void {
    const view = this.game.get();
    if (this.status.get() !== 'playing' || view === null || !holdsRobber(view, this.mySeat.get()))
      return;
    this.sendBody({ t: 'ROBBER_HOVER', d: { hex } });
  }

  setReady(ready: boolean): Promise<SessionResult> {
    const lobby = this.lobby.get();
    if (lobby === null) return Promise.resolve({ ok: false, error: { code: 'NOT_IN_LOBBY' } });
    return Promise.resolve(
      this.request({ t: 'SET_READY', d: { ready, configVersion: lobby.configVersion } }),
    );
  }

  act(action: Action): Promise<ActionOutcome> {
    const status = this.status.get();
    if (status === 'closed') return Promise.resolve({ ok: false, reason: 'CLOSED' });
    if (status === 'ended') return Promise.resolve({ ok: false, reason: 'GAME_OVER' });
    if (status !== 'playing' && status !== 'paused')
      return Promise.resolve({ ok: false, reason: 'NOT_PLAYING' });
    if (status === 'paused') return Promise.resolve({ ok: false, reason: 'GAME_PAUSED' });
    const actionId = this.deps.randomUuid();
    return new Promise<ActionOutcome>((resolve) => {
      const timer = this.deps.timers.setTimeout(() => {
        this.pending.delete(actionId);
        resolve({ ok: false, reason: 'TIMEOUT' });
      }, ACTION_RESPONSE_DEADLINE_MS);
      this.pending.set(actionId, { resolve, timer });
      const sent = this.sendBody({
        t: 'ACTION',
        d: { actionId, baseVersion: Math.max(0, this.version), action },
      });
      if (!sent) this.settle(actionId, { ok: false, reason: 'CLOSED' });
    });
  }

  private settle(actionId: string, outcome: ActionOutcome): void {
    const entry = this.pending.get(actionId);
    if (entry === undefined) return;
    this.deps.timers.clearTimeout(entry.timer);
    this.pending.delete(actionId);
    entry.resolve(outcome);
  }

  clearRejection(): void {
    this.lastRejection.set(null);
  }

  leave(): Promise<void> {
    if (this.status.get() === 'closed') return Promise.resolve();
    this.sendBody({ t: 'GOODBYE', d: { reason: 'leave' } });
    this.finish({ kind: 'left' });
    return Promise.resolve();
  }

  // --- internals ------------------------------------------------------------------------------

  private request(body: MessageBody): SessionResult {
    if (this.status.get() !== 'lobby')
      return {
        ok: false,
        error: { code: this.status.get() === 'closed' ? 'CLOSED' : 'NOT_IN_LOBBY' },
      };
    return this.sendBody(body) ? { ok: true } : { ok: false, error: { code: 'CLOSED' } };
  }

  private sendBody(body: MessageBody): boolean {
    const text = encode(envelope(body, ++this.n));
    return text.ok && this.link.send(text.value).ok;
  }

  private watch(): void {
    this.follow();
    this.watchdog = this.deps.timers.setInterval(() => {
      this.checkHost();
    }, HEARTBEAT_MS);
  }

  private follow(): void {
    this.lastSeen = this.deps.now();
    this.offs.push(
      this.link.onMessage((text) => {
        this.onText(text);
      }),
      this.link.onState((s) => {
        if (s === 'open') this.onOpen();
        if (s === 'closed') this.onLost();
        if (s === 'unstable') this.connection.set('unstable');
      }),
    );
  }

  /** Lets go of the link without a word to anybody. */
  private unlink(): void {
    this.clearHello();
    for (const off of this.offs) off();
    this.offs = [];
    this.link.close();
  }

  private onLost(): void {
    const status = this.status.get();
    const problem = this.link.problem ?? null;
    if (status === 'closed') return;
    // Trying again does not bring the allowance of today back.
    if (problem === 'spent') this.finish({ kind: 'online', problem });
    else if (status === 'joining' && this.canJoinAgain(problem)) {
      this.earlier.push(...(this.link.report?.() ?? []));
      this.unlink();
      this.joinTimer = this.deps.timers.setTimeout(
        () => {
          this.joinAgain();
        },
        retryDelay(this.joinAttempts++ - 1),
      );
    } else if (status === 'joining' && problem !== null) this.finish({ kind: 'online', problem });
    else if (status === 'joining')
      this.finish({ kind: this.link.unheard?.() === true ? 'unheard' : 'connection_failed' });
    else if (this.room === null || status === 'ended') this.finish({ kind: 'host_lost' });
    else this.comeBack();
  }

  /** A wrong code stays wrong; no network, or for somebody with a seat a host who is away, may pass. */
  private canJoinAgain(problem: RelayProblem | null): boolean {
    const passing =
      problem === 'unreachable' || (problem === 'host_away' && this.rejoin !== undefined);
    return this.room !== null && passing && this.joinAttempts < JOIN_ATTEMPTS;
  }

  private joinAgain(): void {
    if (this.room === null) return;
    this.deps.timers.clearTimeout(this.joinTimer);
    this.joinTimer = null;
    this.link = this.room.connect();
    this.follow();
  }

  /** Online the way back needs nobody's help: wait a little, connect again and show the seat's token. */
  private comeBack(): void {
    const now = this.deps.now();
    this.away ??= { since: now, attempt: 0, timer: null };
    const { away } = this;
    if (now - away.since > GIVE_UP_MS) {
      this.finish({ kind: 'host_lost' });
      return;
    }
    this.unlink();
    this.history?.stop();
    this.history = null;
    for (const id of [...this.pending.keys()]) this.settle(id, { ok: false, reason: 'CLOSED' });
    this.connection.set('lost');
    const status = this.status.get();
    if (status === 'playing' || status === 'paused') {
      const me = this.mySeat.get();
      this.clock.set(null);
      this.pausedSeats.set(me === null ? [] : [me]);
      this.status.set('paused');
    }
    away.timer = this.deps.timers.setTimeout(() => {
      this.tryAgain();
    }, retryDelay(away.attempt++));
  }

  private tryAgain(): void {
    if (this.away === null || this.room === null) return;
    this.deps.timers.clearTimeout(this.away.timer);
    this.away.timer = null;
    this.link = this.room.connect();
    this.follow();
  }

  private onOpen(): void {
    const seat = this.away === null ? null : this.rejoinRecord;
    const rejoin =
      seat === null ? this.rejoin : { sessionId: seat.sessionId, seatToken: seat.seatToken };
    this.sendBody({
      t: 'HELLO',
      d: {
        appVersion: this.deps.appVersion,
        rulesVersion: RULES_VERSION,
        protocolVersion: PROTOCOL_VERSION,
        name: this.name,
        ...(this.playerId === undefined ? {} : { playerId: this.playerId }),
        ...(this.paint === undefined ? {} : { paint: this.paint }),
        ...(this.badges === undefined ? {} : { badges: this.badges }),
        ...(rejoin ?? {}),
      },
    });
    this.helloTimer = this.deps.timers.setTimeout(() => {
      if (this.status.get() === 'joining') this.finish({ kind: 'connection_failed' });
      else this.onLost();
    }, HELLO_DEADLINE_MS);
  }

  private onText(text: string): void {
    if (this.status.get() === 'closed') return;
    const decoded = decode(text, 'host');
    if (!decoded.ok) {
      if (decoded.error.kind === 'unsupported_version' && this.status.get() === 'joining')
        this.finish({ kind: 'rejected', code: 'VERSION_MISMATCH' });
      return;
    }
    this.lastSeen = this.deps.now();
    if (this.connection.get() !== 'ok') this.connection.set('ok');
    const body = decoded.value as MessageBody;
    switch (body.t) {
      case 'WELCOME':
        if (this.status.get() !== 'joining' && this.away === null) return;
        this.away = null;
        this.pausedSeats.set([]);
        this.clearHello();
        this.seatToken = body.d.seatToken;
        this.sessionId = body.d.sessionId;
        this.mySeat.set(body.d.seat);
        if (body.d.lobby !== undefined) this.lobby.set(body.d.lobby);
        if (body.d.snapshot !== undefined) {
          this.applySnapshot(body.d.snapshot);
          this.status.set('playing');
        } else {
          this.status.set('lobby');
        }
        this.shareHistory();
        return;
      case 'REJECT':
        // The host is only busy with somebody else.
        if (this.away !== null && body.d.reason === 'HOST_BUSY') {
          this.comeBack();
          return;
        }
        // The room is the host's for good, and the game in it is a new one: join that.
        if (
          this.room !== null &&
          this.rejoin !== undefined &&
          this.status.get() === 'joining' &&
          body.d.reason === 'SESSION_MISMATCH'
        ) {
          this.rejoin = undefined;
          this.unlink();
          this.link = this.room.connect();
          this.follow();
          return;
        }
        this.finish({ kind: 'rejected', code: body.d.reason });
        return;
      case 'LOBBY_UPDATE':
        this.lobby.set(body.d.lobby);
        this.shareHistory(); // after a rejoin the lobby comes on its own
        if (body.d.lobby.status === 'starting' && this.status.get() === 'lobby')
          this.status.set('starting');
        if (body.d.lobby.status === 'open' && this.status.get() === 'starting')
          this.status.set('lobby');
        return;
      case 'LOBBY_REJECT':
        this.lastRejection.set(body.d.code);
        return;
      case 'START_GAME':
        this.startPlan.set({
          config: body.d.config,
          seed: body.d.seed ?? '',
          seatOrder: body.d.seatOrder,
        });
        this.status.set('playing');
        return;
      case 'STATE':
        this.applySnapshot(body.d.view);
        return;
      case 'STATE_UPDATE':
        this.applyUpdate(body.d);
        return;
      case 'GAME_STATS':
        this.stats.set(body.d);
        return;
      case 'GAME_SUMMARY':
        if (this.status.get() === 'ended') this.summary.set(body.d);
        return;
      case 'BADGE_NEWS':
        if (this.status.get() === 'ended') this.badgeNews.set(body.d);
        return;
      case 'EMOTE_NEWS':
        // Never one's own: this phone has shown that already.
        if (inGame(this.status.get()) && body.d.seat !== this.mySeat.get())
          this.emoteNews.set(body.d);
        return;
      case 'ROBBER_HOVER_NEWS': {
        const { seat, hex } = body.d;
        const view = this.game.get();
        const shown = view !== null && seat !== this.mySeat.get() && holdsRobber(view, seat);
        this.robberHover.set(shown && hex !== null ? { seat, hex } : null);
        return;
      }
      case 'CLOCK': {
        const { leftMs, totalMs } = body.d;
        this.clock.set(leftMs === null ? null : { endsAt: this.deps.now() + leftMs, totalMs });
        return;
      }
      case 'PAUSE':
        this.clock.set(null);
        this.pausedSeats.set(body.d.seats ?? []);
        if (this.status.get() === 'playing') this.status.set('paused');
        return;
      case 'RESUME':
        this.pausedSeats.set([]);
        if (this.status.get() === 'paused') this.status.set('playing');
        return;
      case 'ACTION_ACK':
        this.settle(body.d.actionId, { ok: true, version: body.d.version });
        return;
      case 'ACTION_REJECT':
        this.settle(body.d.actionId, { ok: false, reason: body.d.reason });
        return;
      case 'HISTORY_HAVE':
      case 'HISTORY_RECORDS':
        this.history?.receive(body);
        return;
      case 'REPLAY':
        this.takeReplay(body);
        return;
      case 'GOODBYE':
        this.finish(fromGoodbye(body.d.reason));
        return;
      case 'PING':
        this.sendBody({ t: 'PONG', d: { t: this.deps.now(), echo: body.d.t } });
        return;
      default:
        return; // PONG, ERROR and game messages: nothing to do in the lobby
    }
  }

  /** Once both sides are known: brings the finished games of this phone and the host together (D-081). */
  private shareHistory(): void {
    const lobby = this.lobby.get();
    if (lobby === null) return;
    const id = (seat: SeatId | null) => lobby.seats.find((s) => s.seat === seat)?.playerId;
    const me = id(this.mySeat.get());
    if (this.history !== null && this.sharedAs === me) return;
    this.sharedAs = me;
    this.history?.stop();
    this.history = startExchange(this.deps, me, id(lobby.hostSeat), (body) => {
      this.sendBody(body);
    });
  }

  /**
   * The game that has just ended has its summary here; before that nothing is taken about it. Anything else is an
   * earlier game, which the exchange of histories judges.
   */
  private takeReplay(body: Extract<MessageBody, { t: 'REPLAY' }>): void {
    const record = this.summary.get()?.record;
    if (record?.gameId !== body.d.gameId) {
      this.history?.receive(body);
      return;
    }
    if (this.replayTaken) return;
    const log = this.inbox.take(body.d);
    if (log === null) return;
    this.replayTaken = true;
    this.deps.replays?.add(log, record).catch(() => undefined);
  }

  private applySnapshot(view: GameView): void {
    const { statics } = splitView(view);
    this.statics = statics;
    this.robberHover.set(null);
    this.version = view.stateVersion;
    this.game.set(view);
    this.hints.set(hintsFromView(view));
    if (view.winner !== null && this.status.get() !== 'closed') this.status.set('ended');
  }

  private applyUpdate(d: {
    version: number;
    dyn: Parameters<typeof mergeView>[1];
    events: GameEvent[];
    viewHash: string;
  }): void {
    if (d.version <= this.version) return; // duplicate
    if (this.statics === null || d.version !== this.version + 1) {
      this.requestResync();
      return;
    }
    const merged = mergeView(this.statics, d.dyn);
    if (hashView(merged) !== d.viewHash) {
      this.requestResync();
      return;
    }
    this.version = d.version;
    this.robberHover.set(null);
    this.game.set(merged);
    this.hints.set(hintsFromView(merged));
    this.events.set([...this.events.get(), ...d.events].slice(-MAX_EVENT_LOG));
    if (merged.winner !== null && this.status.get() !== 'closed') this.status.set('ended');
  }

  private requestResync(): void {
    const now = this.deps.now();
    if (now - this.lastResyncAt < RESYNC_MIN_GAP_MS) return;
    this.lastResyncAt = now;
    this.sendBody({ t: 'RESYNC_REQUEST', d: { haveVersion: Math.max(0, this.version) } });
  }

  private checkHost(): void {
    if (this.status.get() === 'closed' || this.status.get() === 'joining') return;
    if (this.away !== null) return;
    const silent = this.deps.now() - this.lastSeen;
    if (silent > PRESENCE_OFFLINE_MS) {
      this.connection.set('lost');
      this.onLost();
    } else if (silent > PRESENCE_UNSTABLE_MS) {
      this.connection.set('unstable');
    }
  }

  private clearHello(): void {
    if (this.helloTimer !== null) this.deps.timers.clearTimeout(this.helloTimer);
    this.helloTimer = null;
  }

  private finish(reason: CloseReason): void {
    if (this.status.get() === 'closed') return;
    if (this.away !== null) this.deps.timers.clearTimeout(this.away.timer);
    this.away = null;
    if (this.joinTimer !== null) this.deps.timers.clearTimeout(this.joinTimer);
    this.joinTimer = null;
    for (const id of [...this.pending.keys()]) this.settle(id, { ok: false, reason: 'CLOSED' });
    if (this.watchdog !== null) this.deps.timers.clearInterval(this.watchdog);
    this.watchdog = null;
    this.unlink();
    this.history?.stop();
    this.clock.set(null);
    this.closeReason.set(reason);
    this.status.set('closed');
  }
}

function fromGoodbye(reason: GoodbyeReason): CloseReason {
  switch (reason) {
    case 'kicked':
      return { kind: 'kicked' };
    case 'host_closed':
      return { kind: 'host_closed' };
    default:
      return { kind: 'host_lost' };
  }
}
