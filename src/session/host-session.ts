import {
  type GameConfig,
  type GameConfigPatch,
  type PresetId,
  type SeatId,
  presetConfig,
} from '../engine';
import {
  HEARTBEAT_MS,
  HELLO_DEADLINE_MS,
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
  isOccupied,
  kick,
  leave,
  openPairing,
  outgoingFor,
  payloadFromText,
  payloadToText,
  setPresence,
  setProfile,
  setReady,
  start,
  startBlockers,
  startGameMessage,
  updateConfig,
  type HostLobby,
  type LobbyRejectCode,
  type LobbyResult,
  type LobbyState,
  type MessageBody,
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
  type SignalingLink,
} from '../transport';
import type { SessionDeps } from './deps';
import { Store, type Observable } from './observable';
import type {
  CloseReason,
  ConnectionHealth,
  GameSession,
  HostControls,
  ProfilePatch,
  SessionError,
  SessionResult,
  SessionStatus,
} from './session';

/** Per-connection limits (docs/04-networking/message-protocol.md, rule 5). */
const MAX_MESSAGES_PER_SECOND = 30;
const MAX_CONSECUTIVE_INVALID = 10;
const OFFER_TTL_MS = 120_000;
const GOODBYE_LINGER_MS = 250;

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
  /** The ANSWER from the joining phone (scanned or pasted). */
  submitAnswer(text: string): Promise<SessionResult>;
  cancel(): void;
}

interface Conn {
  link: SignalingLink;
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
}

export interface HostSessionOptions {
  hostName: string;
  config?: GameConfig;
}

/**
 * The host: the authoritative lobby (and, from S1-M5, game) on this device. The host plays seat s0
 * through the same lobby code path as every remote seat. Only the host will ever save a game.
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

  private host: HostLobby;
  private readonly conns = new Set<Conn>();
  private heartbeat: unknown = null;
  private pairing: {
    state: HostPairing;
    conn: Conn;
    handle: Store<PairingPhase>;
    code: Store<string | null>;
    failure: Store<string | null>;
    expiry: unknown;
  } | null = null;

  private constructor(
    private readonly deps: SessionDeps,
    initial: HostLobby,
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
      config: options.config ?? presetConfig('standard', 3),
    });
    if (!created.ok) return { ok: false, error: { code: 'REFUSED', reason: created.error.code } };
    return { ok: true, session: new HostSession(deps, created.host) };
  }

  // --- lobby intents (the host's own seat) -----------------------------------------------------

  setProfile(patch: ProfilePatch): Promise<SessionResult> {
    return this.setSeatProfile('s0', patch);
  }

  setSeatProfile(seat: SeatId, patch: ProfilePatch): Promise<SessionResult> {
    return Promise.resolve(this.apply(setProfile(this.host, 's0', seat, patch), 'rejection'));
  }

  setReady(ready: boolean): Promise<SessionResult> {
    return Promise.resolve(
      this.apply(setReady(this.host, 's0', ready, this.host.lobby.configVersion), 'rejection'),
    );
  }

  updateConfig(patch: GameConfigPatch): Promise<SessionResult> {
    return Promise.resolve(this.apply(updateConfig(this.host, 's0', patch)));
  }

  /** Replaces every option with a preset, keeping the player count unless the preset sets one. */
  applyPreset(id: PresetId): Promise<SessionResult> {
    const current = this.host.lobby.config.playerCount;
    const c = presetConfig(id, current);
    return this.updateConfig({
      playerCount: c.playerCount,
      seatOrderMode: c.seatOrderMode,
      board: { layout: c.board.layout, balance: c.board.balance },
      victoryTarget: c.victoryTarget,
      discardLimit: c.discardLimit,
      startingMode: c.startingMode,
      ...(c.fixedHand === undefined ? {} : { fixedHand: c.fixedHand }),
      friendlyRobber: c.friendlyRobber,
      tradeMode: c.tradeMode,
      longestRoadMin: c.longestRoadMin,
      largestArmyMin: c.largestArmyMin,
      ...(c.twoPlayer === undefined ? {} : { twoPlayer: c.twoPlayer }),
    });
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
    const r = start(this.host, 's0', this.deps.randomSeed());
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
    this.status.set('playing');
    return Promise.resolve({ ok: true });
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

    const link = this.deps.createLink();
    const conn = this.attach(link);
    const offer = await link.createOffer({
      pairingId: this.deps.random32(),
      seatHint: Number(seat.slice(1)),
      rejoin: false,
    });
    if (!offer.ok) {
      this.closeConn(conn);
      this.cancelOpenPairing();
      return { ok: false, error: { code: 'REFUSED', reason: 'offer_failed' } };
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
    this.pairing = { state: started.value, conn, handle, code, failure, expiry };
    return {
      ok: true,
      handle: {
        seat,
        phase: handle,
        offerText: text.value,
        confirmationCode: code,
        failure,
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
    const accepted = await conn.link.acceptAnswer(parsed.value);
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

  // --- leaving -----------------------------------------------------------------------------------

  async leave(): Promise<void> {
    if (this.status.get() === 'closed') return;
    const r = closeLobby(this.host, 's0');
    if (r.ok) this.route(outgoingFor(this.host, r.effects));
    this.shutdown({ kind: 'left' });
    return Promise.resolve();
  }

  private shutdown(reason: CloseReason): void {
    if (this.heartbeat !== null) this.deps.timers.clearInterval(this.heartbeat);
    this.heartbeat = null;
    if (this.pairing !== null) this.endPairing('cancelled');
    for (const c of [...this.conns]) this.lingerClose(c);
    this.closeReason.set(reason);
    this.status.set('closed');
  }

  // --- connections -------------------------------------------------------------------------------

  private attach(link: SignalingLink): Conn {
    const now = this.deps.now();
    const conn: Conn = {
      link,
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
    };
    conn.offs.push(
      link.onMessage((text) => {
        this.onText(conn, text);
      }),
      link.onState((s) => {
        if (s === 'open' && conn.seat === null) {
          conn.helloTimer = this.deps.timers.setTimeout(() => {
            if (conn.seat === null) this.dropConn(conn);
          }, HELLO_DEADLINE_MS);
        }
        if (s === 'closed') this.dropConn(conn);
      }),
    );
    this.conns.add(conn);
    return conn;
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
      if (++conn.invalidStreak >= MAX_CONSECUTIVE_INVALID) this.dropConn(conn);
      return;
    }
    conn.invalidStreak = 0;
    conn.lastSeen = now;
    const body = decoded.value as MessageBody;
    if (body.t === 'PONG' && conn.seat !== null) {
      this.applyPresence(conn.seat, 'connected', Math.max(0, now - body.d.echo));
      return;
    }
    const result = handleClientMessage(this.host, conn.seat, body, {
      seatToken: this.deps.randomSecretId(),
      nowMs: now,
    });
    this.host = result.host;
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
    if (result.close === true) this.lingerClose(conn);
    this.updateHealth();
  }

  /** The connection is gone or must go: free the seat (lobby), tell the others, stop the pairing. */
  private dropConn(conn: Conn): void {
    if (conn.closed) return;
    const seat = conn.seat;
    this.closeConn(conn);
    if (seat !== null) {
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
    if (this.pairing?.conn === conn) this.failPairing('CONNECT_FAILED');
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
      seats.some((s) => s.state === 'unstable' || s.state === 'disconnected') ? 'unstable' : 'ok',
    );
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
