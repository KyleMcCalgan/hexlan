import { RULES_VERSION, type GameRecord, type SecretId } from '../engine';
import {
  HISTORY_IDS_PER_MESSAGE,
  HISTORY_RECORDS_PER_MESSAGE,
  MAX_MESSAGE_BYTES,
  REPLAYS_PER_CONNECTION,
  utf8ByteLength,
  type MessageBody,
} from '../protocol';
import type { SessionDeps } from './deps';
import { ReplayInbox, replayMessages } from './replay-exchange';

/** The finished games this device keeps (D-081). Adding a game it already has changes nothing. */
export interface GameHistory {
  list(): Promise<GameRecord[]>;
  add(records: GameRecord[]): Promise<void>;
}

/** Four messages a second at most, far below the host's limit, so that the game always has room. */
const GAP_MS = 250;
/** Per connection and direction. The newest games go first; two people do not play this many. */
const MAX_GAMES = 2_000;
const MAX_HAVE_MESSAGES = MAX_GAMES / HISTORY_IDS_PER_MESSAGE;
/** How many games are looked up to find the replays to send; most phones have the newest ones. */
const MAX_REPLAY_LOOKUPS = REPLAYS_PER_CONNECTION * 4;
/** Leaves room for the envelope. */
const MAX_RECORD_BYTES = MAX_MESSAGE_BYTES - 1_024;

/** True when both took part, each once. */
function playedTogether(record: GameRecord, me: SecretId, peer: SecretId): boolean {
  const times = (id: SecretId) => record.players.filter((p) => p.playerId === id).length;
  return times(me) === 1 && times(peer) === 1;
}

/** As many records per message as fit; one that never fits is left out. */
function pack(records: readonly GameRecord[]): GameRecord[][] {
  const out: GameRecord[][] = [];
  let bytes = 0;
  for (const record of records) {
    const size = utf8ByteLength(JSON.stringify(record)) + 1;
    if (size > MAX_RECORD_BYTES) continue;
    const last = out.at(-1);
    if (
      last === undefined ||
      last.length === HISTORY_RECORDS_PER_MESSAGE ||
      bytes + size > MAX_RECORD_BYTES
    ) {
      out.push([record]);
      bytes = size;
    } else {
      last.push(record);
      bytes += size;
    }
  }
  return out;
}

/**
 * Brings the histories of two connected phones together: each says which of their common games it has and sends the
 * other what is missing, with the replays of a few (D-096). The other side is not trusted: only games in which both
 * took part are sent or accepted, and the work is bounded. Nothing that goes wrong here reaches the game.
 */
export class HistoryExchange {
  private readonly mine: Promise<GameRecord[]>;
  private readonly theirs = new Set<string>();
  private haveMessages = 0;
  private listEnded = false;
  private accepted = 0;
  private readonly queue: MessageBody[] = [];
  private timer: unknown = null;
  private stopped = false;
  /** The common games by id: this phone's, and those that have just come. */
  private readonly records = new Map<SecretId, GameRecord>();
  /** Games whose replay may come: asked for, or with a record that has just arrived. */
  private readonly expected = new Set<SecretId>();
  private replaysTaken = 0;
  private readonly inbox = new ReplayInbox();

  constructor(
    private readonly deps: Pick<SessionDeps, 'timers' | 'replays'>,
    private readonly history: GameHistory,
    private readonly me: SecretId,
    private readonly peer: SecretId,
    private readonly send: (body: MessageBody) => void,
  ) {
    this.mine = this.load();
    void this.mine.then(async (games) => {
      for (const r of games) this.records.set(r.gameId, r);
      const wants = await this.wanted(games);
      for (const id of wants) this.expected.add(id);
      const ids = games.map((r) => r.gameId);
      for (let i = 0; i === 0 || i < ids.length; i += HISTORY_IDS_PER_MESSAGE) {
        const last = i + HISTORY_IDS_PER_MESSAGE >= ids.length;
        this.enqueue({
          t: 'HISTORY_HAVE',
          d: {
            ids: ids.slice(i, i + HISTORY_IDS_PER_MESSAGE),
            last,
            ...(last && wants.length > 0 ? { wants } : {}),
          },
        });
      }
    });
  }

  /** Takes a HISTORY_* or REPLAY message from the other side. */
  receive(body: MessageBody): void {
    if (this.stopped) return;
    if (body.t === 'HISTORY_HAVE') {
      this.haveMessages += 1;
      if (this.listEnded || this.haveMessages > MAX_HAVE_MESSAGES) return;
      for (const id of body.d.ids) this.theirs.add(id);
      if (!body.d.last) return;
      this.listEnded = true;
      const wants = new Set(body.d.wants);
      void this.mine.then(async (games) => {
        for (const records of pack(games.filter((r) => !this.theirs.has(r.gameId))))
          this.enqueue({ t: 'HISTORY_RECORDS', d: { records } });
        await this.sendReplays(
          games.filter((r) => !this.theirs.has(r.gameId) || wants.has(r.gameId)),
        );
      });
    } else if (body.t === 'HISTORY_RECORDS') {
      this.accepted += body.d.records.length;
      if (this.accepted > MAX_GAMES) return;
      const good = body.d.records.filter((r) => playedTogether(r, this.me, this.peer));
      for (const r of good) {
        this.expected.add(r.gameId);
        if (!this.records.has(r.gameId)) this.records.set(r.gameId, r);
      }
      if (good.length > 0) this.history.add(good).catch(() => undefined);
    } else if (body.t === 'REPLAY') {
      this.takeReplay(body.d);
    }
  }

  private takeReplay(d: Extract<MessageBody, { t: 'REPLAY' }>['d']): void {
    const keeper = this.deps.replays;
    if (keeper === undefined) return;
    if (d.part === 0) {
      if (!this.expected.has(d.gameId) || this.replaysTaken >= REPLAYS_PER_CONNECTION) return;
      this.replaysTaken += 1;
    }
    const log = this.inbox.take(d);
    const record = this.records.get(d.gameId);
    if (log === null || record === undefined) return;
    this.expected.delete(d.gameId);
    keeper.add(log, record).catch(() => undefined);
  }

  private async wanted(games: readonly GameRecord[]): Promise<SecretId[]> {
    const keeper = this.deps.replays;
    if (keeper === undefined) return [];
    try {
      const wants = await keeper.wants(games.map((r) => r.gameId));
      return wants.slice(0, REPLAYS_PER_CONNECTION);
    } catch {
      return [];
    }
  }

  /** `games` are those the other phone may be without, the newest first. */
  private async sendReplays(games: readonly GameRecord[]): Promise<void> {
    const keeper = this.deps.replays;
    if (keeper === undefined) return;
    let sent = 0;
    for (const { gameId } of games.slice(0, MAX_REPLAY_LOOKUPS)) {
      if (this.stopped || sent === REPLAYS_PER_CONNECTION) return;
      const log = await keeper.log(gameId).catch(() => null);
      // The other phone could not rebuild a game of other rules.
      if (log?.rulesVersion !== RULES_VERSION) continue;
      const parts = replayMessages(gameId, log);
      for (const part of parts) this.enqueue(part);
      if (parts.length > 0) sent += 1;
    }
  }

  stop(): void {
    this.stopped = true;
    this.queue.length = 0;
    if (this.timer !== null) this.deps.timers.clearTimeout(this.timer);
    this.timer = null;
  }

  private async load(): Promise<GameRecord[]> {
    try {
      return (await this.history.list())
        .filter((r) => playedTogether(r, this.me, this.peer))
        .sort((a, b) => b.finishedAt - a.finishedAt)
        .slice(0, MAX_GAMES);
    } catch {
      return [];
    }
  }

  private enqueue(body: MessageBody): void {
    if (this.stopped) return;
    this.queue.push(body);
    if (this.timer === null) this.sendNext();
  }

  private sendNext(): void {
    this.timer = null;
    const next = this.queue.shift();
    if (next === undefined) return;
    this.timer = this.deps.timers.setTimeout(() => {
      this.sendNext();
    }, GAP_MS);
    this.send(next);
  }
}

/** Starts the exchange when this device keeps a history and both sides are known; otherwise there is none. */
export function startExchange(
  deps: SessionDeps,
  me: SecretId | undefined,
  peer: SecretId | undefined,
  send: (body: MessageBody) => void,
): HistoryExchange | null {
  if (deps.history === undefined || me === undefined || peer === undefined || me === peer)
    return null;
  return new HistoryExchange(deps, deps.history, me, peer, send);
}
