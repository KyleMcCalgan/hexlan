import type { GameRecord, SecretId } from '../engine';
import {
  HISTORY_IDS_PER_MESSAGE,
  HISTORY_RECORDS_PER_MESSAGE,
  MAX_MESSAGE_BYTES,
  utf8ByteLength,
  type MessageBody,
} from '../protocol';
import type { SessionDeps } from './deps';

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
 * other what is missing. The other side is not trusted: only games in which both took part are sent or accepted, and
 * the work is bounded. Nothing that goes wrong here reaches the game.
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

  constructor(
    private readonly deps: Pick<SessionDeps, 'timers'>,
    private readonly history: GameHistory,
    private readonly me: SecretId,
    private readonly peer: SecretId,
    private readonly send: (body: MessageBody) => void,
  ) {
    this.mine = this.load();
    void this.mine.then((games) => {
      const ids = games.map((r) => r.gameId);
      for (let i = 0; i === 0 || i < ids.length; i += HISTORY_IDS_PER_MESSAGE)
        this.enqueue({
          t: 'HISTORY_HAVE',
          d: {
            ids: ids.slice(i, i + HISTORY_IDS_PER_MESSAGE),
            last: i + HISTORY_IDS_PER_MESSAGE >= ids.length,
          },
        });
    });
  }

  /** Takes a HISTORY_* message from the other side. */
  receive(body: MessageBody): void {
    if (this.stopped) return;
    if (body.t === 'HISTORY_HAVE') {
      this.haveMessages += 1;
      if (this.listEnded || this.haveMessages > MAX_HAVE_MESSAGES) return;
      for (const id of body.d.ids) this.theirs.add(id);
      if (!body.d.last) return;
      this.listEnded = true;
      void this.mine.then((games) => {
        for (const records of pack(games.filter((r) => !this.theirs.has(r.gameId))))
          this.enqueue({ t: 'HISTORY_RECORDS', d: { records } });
      });
    } else if (body.t === 'HISTORY_RECORDS') {
      this.accepted += body.d.records.length;
      if (this.accepted > MAX_GAMES) return;
      const good = body.d.records.filter((r) => playedTogether(r, this.me, this.peer));
      if (good.length > 0) this.history.add(good).catch(() => undefined);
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
