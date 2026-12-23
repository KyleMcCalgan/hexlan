import { presetConfig, type GameConfig, type GameRecord, type ReplayLog } from '../../src/engine';
import type { MemoryLinkHub } from '../../src/transport';
import {
  createLocalTable,
  type LocalTable,
  type LocalTableOptions,
  type ReplayKeeper,
  type SessionDeps,
  type SessionTimers,
} from '../../src/session';

/** One manual clock shared by the host and every client, with intervals. */
export class SessionClock implements SessionTimers {
  now = 1_000;
  private next = 1;
  private scheduled = new Map<number, { at: number; fn: () => void; every?: number }>();

  setTimeout(fn: () => void, ms: number): unknown {
    const id = this.next++;
    this.scheduled.set(id, { at: this.now + ms, fn });
    return id;
  }

  clearTimeout(handle: unknown): void {
    if (typeof handle === 'number') this.scheduled.delete(handle);
  }

  setInterval(fn: () => void, ms: number): unknown {
    const id = this.next++;
    this.scheduled.set(id, { at: this.now + ms, fn, every: ms });
    return id;
  }

  clearInterval(handle: unknown): void {
    this.clearTimeout(handle);
  }

  /** Runs everything due up to `now + ms`, calling `between` after each timer so messages can flow. */
  advance(ms: number, between: () => void = () => undefined): void {
    const target = this.now + ms;
    for (;;) {
      const due = [...this.scheduled.entries()]
        .filter(([, t]) => t.at <= target)
        .sort((a, b) => a[1].at - b[1].at);
      const first = due[0];
      if (first === undefined) break;
      const [id, t] = first;
      this.now = t.at;
      if (t.every === undefined) this.scheduled.delete(id);
      else t.at += t.every;
      t.fn();
      between();
    }
    this.now = target;
  }
}

/** The replays of one phone, without rebuilding anything: what the session hands over is what is kept. */
export class MemoryReplays implements ReplayKeeper {
  readonly games = new Map<string, { log: ReplayLog; record: GameRecord }>();
  adds = 0;
  /** Every list this phone was asked about. */
  readonly asked: string[][] = [];

  add(log: ReplayLog, record: GameRecord) {
    this.adds += 1;
    if (!this.games.has(record.gameId))
      this.games.set(record.gameId, structuredClone({ log, record }));
    return Promise.resolve();
  }

  log(gameId: string) {
    return Promise.resolve(this.games.get(gameId)?.log ?? null);
  }

  wants(gameIds: readonly string[]) {
    this.asked.push([...gameIds]);
    return Promise.resolve(gameIds.filter((id) => !this.games.has(id)));
  }
}

let counter = 0;

export function makeDepsFactory(clock: SessionClock, appVersion = 'test') {
  return (hub: MemoryLinkHub): SessionDeps => ({
    createLink: () => hub.createLink(),
    now: () => clock.now,
    wallClock: () => 1_800_000_000_000 + clock.now,
    timers: clock,
    random32: () => 0x10000000 + ++counter,
    randomSecretId: () => `secret${String(++counter).padStart(16, '0')}`,
    randomUuid: () => `00000000-0000-4000-8000-${String(++counter).padStart(12, '0')}`,
    randomSeed: () => `seed-${String(++counter).padStart(8, '0')}`,
    appVersion,
  });
}

export interface Table extends LocalTable {
  clock: SessionClock;
  deps: SessionDeps;
  /** Advances time in 100 ms steps, delivering messages after every step. */
  tick(ms: number): void;
}

export async function newTable(
  options: Omit<LocalTableOptions, 'makeDeps' | 'config'> & {
    config?: GameConfig | undefined;
  } = {},
): Promise<Table> {
  // A new lobby is for two (D-080); most tests want a table of three. `undefined` asks for the real default.
  const { config, ...rest } = { config: presetConfig('standard', 3), ...options };
  const clock = new SessionClock();
  let deps: SessionDeps | undefined;
  const table = await createLocalTable({
    ...rest,
    ...(config === undefined ? {} : { config }),
    makeDeps: (hub) => {
      deps = makeDepsFactory(clock)(hub);
      return deps;
    },
  });
  if (deps === undefined) throw new Error('deps missing');
  const flush = () => {
    table.network.flush();
  };
  return {
    ...table,
    clock,
    deps,
    tick(ms: number) {
      for (let t = 0; t < ms; t += 100) {
        clock.advance(100, flush);
        flush();
      }
    },
  };
}
