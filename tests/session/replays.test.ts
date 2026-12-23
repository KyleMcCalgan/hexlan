import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  MAX_MOVES,
  RULES_VERSION,
  applyConfigPatch,
  buildReplay,
  centredShape,
  createGame,
  freePortPlaces,
  applyAction,
  hashState,
  presetConfig,
  projectFor,
  replay,
  replayTables,
  splitView,
  suggestSupplies,
  type GameConfig,
  type GameRecord,
  type GameState,
  type Move,
  type ReplayLog,
  type SeatId,
} from '../../src/engine';
import { Rng, seedToState } from '../../src/engine/rng';
import { randomMove } from '../../src/engine/testing/bot';
import { players } from '../../src/engine/testing/kit';
import { memoryStorage, type AppStorage } from '../../src/persistence';
import {
  MAX_MESSAGE_BYTES,
  REPLAYS_PER_CONNECTION,
  REPLAY_MAX_PARTS,
  decode,
  encode,
  envelope,
  utf8ByteLength,
  type MessageBody,
} from '../../src/protocol';
import { ClientSession, HostSession, type GameHistory } from '../../src/session';
import { MAX_LOG_BYTES, ReplayInbox, replayMessages } from '../../src/session/replay-exchange';
import {
  listSavedGames,
  loadSavedGame,
  packSave,
  slotKey,
  unpackSave,
  type SavedGame,
} from '../../src/session/saved-game';
import { MemoryLinkHub, MemoryNetwork } from '../../src/transport';
import { playedGame, type PlayedGame } from '../kit/replay-kit';
import { gameId, pid } from '../kit/record-kit';
import { MemoryReplays, SessionClock, makeDepsFactory } from '../kit/session-kit';
import { parsers } from '../kit/storage-kit';

const PEOPLE = [pid('a'), pid('b'), pid('c'), pid('d')];
const [ann, bo] = [pid('a'), pid('b')];

class MemoryHistory implements GameHistory {
  readonly games = new Map<string, GameRecord>();
  list() {
    return Promise.resolve([...this.games.values()]);
  }
  add(records: GameRecord[]) {
    for (const r of records) if (!this.games.has(r.gameId)) this.games.set(r.gameId, r);
    return Promise.resolve();
  }
}

/** What stays on one phone from one game to the next. */
const phone = () => ({ history: new MemoryHistory(), replays: new MemoryReplays() });
type Phone = ReturnType<typeof phone>;

interface Sent {
  to: number;
  body: MessageBody;
}
interface Inner {
  engine: GameState;
  noted: { bytes: number; moves: unknown[] } | null;
  conns: Set<{ seat: SeatId | null }>;
  onText(c: unknown, t: string): void;
  send(c: unknown, b: MessageBody): void;
}
const inner = (host: HostSession) => host as unknown as Inner;
interface Wire {
  link: { send(t: string): void; close(): void };
  onText(t: string): void;
}
const wire = (s: ClientSession) => s as unknown as Wire;

/** One table where every phone has a history and replays of its own. */
async function meet(
  phones: Phone[],
  options: { config?: GameConfig; storage?: AppStorage; start?: boolean } = {},
) {
  const clock = new SessionClock();
  const network = new MemoryNetwork();
  const hub = new MemoryLinkHub(network);
  const base = makeDepsFactory(clock)(hub);
  const deps = phones.map((p) => ({ ...base, ...p }));
  const count = phones.length as 2 | 3 | 4;
  const hostDeps = deps[0];
  if (hostDeps === undefined) throw new Error('no phones');
  const saves =
    options.storage === undefined ? {} : { saves: () => options.storage?.saves ?? null };
  const made = HostSession.create(hostDeps, {
    hostName: 'P0',
    playerId: ann,
    config: options.config ?? { ...presetConfig('standard', count), victoryTarget: 4 },
    ...saves,
  });
  if (!made.ok) throw new Error('no host');
  let host = made.session;

  /** Lets time pass, with the promises of the keepers and the messages in between. */
  const tick = async (ms: number) => {
    for (let t = 0; t < ms; t += 50) {
      await new Promise((done) => {
        setImmediate(done);
      });
      clock.advance(50, () => {
        network.flush();
      });
      network.flush();
    }
  };

  const clients: ClientSession[] = [];
  /** Every message that reaches each client, by the number of its phone. */
  const received: Sent[] = [];
  const join = async (
    n: number,
    rejoin?: { seat: SeatId; sessionId: string; seatToken: string },
  ) => {
    const pairing = await (rejoin === undefined
      ? host.addPlayer()
      : host.reconnectSeat(rejoin.seat));
    if (!pairing.ok) throw new Error('no pairing');
    const own = deps[n];
    if (own === undefined) throw new Error('no phone');
    const joined = await ClientSession.join(own, {
      offerText: pairing.handle.offerText,
      name: `P${String(n)}`,
      playerId: PEOPLE[n] ?? ann,
      ...(rejoin === undefined
        ? {}
        : { rejoin: { sessionId: rejoin.sessionId, seatToken: rejoin.seatToken } }),
    });
    if (!joined.ok) throw new Error('no join');
    const session = joined.session;
    const original = wire(session).onText.bind(session);
    wire(session).onText = (text) => {
      const m = decode(text, 'host');
      if (m.ok) received.push({ to: n, body: m.value });
      original(text);
    };
    await pairing.handle.submitAnswer(session.answerText);
    network.flush();
    clients[n - 1] = session;
    return session;
  };
  for (let n = 1; n < count; n += 1) await join(n);

  const start = async () => {
    for (const c of clients) await c.setReady(true);
    network.flush();
    await host.setReady(true);
    expect(await host.start()).toEqual({ ok: true });
    network.flush();
  };
  if (options.start === true) await start();

  const rng = new Rng(seedToState(`replay-moves-${String(count)}`));
  /** Random players play on, each through their own phone, until somebody has won or `moves` are made. */
  const play = async (moves = Infinity, before: (state: GameState) => void = () => undefined) => {
    let made = 0;
    for (let tries = 0; made < moves && inner(host).engine.winner === null; tries += 1) {
      if (tries > 100_000) throw new Error('nobody wins');
      const move = randomMove(inner(host).engine, rng);
      if (!applyAction(inner(host).engine, move.action, move.seat).ok) continue;
      before(inner(host).engine);
      const by = move.seat === 's0' ? host : clients.find((c) => c.mySeat.get() === move.seat);
      if (by === undefined) throw new Error('nobody sits there');
      const outcome = by.act(move.action);
      network.flush();
      expect((await outcome).ok).toBe(true);
      made += 1;
      // Keeps every phone far below the host's limit of messages a second.
      clock.advance(100, () => {
        network.flush();
      });
      network.flush();
    }
  };

  return {
    get host() {
      return host;
    },
    set host(next: HostSession) {
      host = next;
    },
    hostDeps,
    clients,
    received,
    network,
    clock,
    tick,
    join,
    start,
    play,
    cut: (s: ClientSession) => {
      wire(s).link.close();
      network.flush();
    },
  };
}

const replaysOf = (phones: Phone[]) => phones.map((p) => [...p.replays.games.values()]);
const replayParts = (sent: Sent[]) => sent.filter((s) => s.body.t === 'REPLAY');

/** The replay built from a kept log ends like the game the host played. */
function expectWholeGame(log: ReplayLog, engine: GameState) {
  const built = buildReplay(gameId(1), log);
  if (built === null) throw new Error('not a whole game');
  expect(replayTables(built).at(-1)?.dyn).toEqual(splitView(projectFor(engine, 'public')).dyn);
}

describe('the replay at the end of a game', () => {
  it.each([2, 3, 4])('reaches all of %i players, the same on every phone', async (count) => {
    const phones = Array.from({ length: count }, phone);
    const t = await meet(phones, { start: true });
    await t.play();
    const [first, ...others] = replaysOf(phones);
    expect(first).toHaveLength(1);
    for (const other of others) expect(other).toEqual(first);
    const kept = first?.[0];
    if (kept === undefined) throw new Error('none');
    const engine = inner(t.host).engine;
    expect(kept.log.rulesVersion).toBe(RULES_VERSION);
    expect(kept.log.setup.seed).toBe(engine.seed);
    expect(kept.log.setup.config).toEqual(engine.config);
    expect(kept.log.moves).toHaveLength(engine.stateVersion);
    expect(kept.record).toEqual(t.host.summary.get()?.record);
    expectWholeGame(kept.log, engine);
  });

  it('is sent after the winning move and not before, and nothing hidden goes out', async () => {
    for (const count of [2, 3, 4]) {
      const phones = Array.from({ length: count }, phone);
      const t = await meet(phones, { start: true });
      const states: GameState[] = [];
      await t.play(Infinity, (state) => states.push(state));
      states.push(inner(t.host).engine);
      for (let n = 1; n < count; n += 1) {
        const mine = t.received.filter((s) => s.to === n).map((s) => s.body);
        const seat = t.clients[n - 1]?.mySeat.get() ?? 's0';
        const won = mine.findIndex((b) => b.t === 'STATE_UPDATE' && b.d.dyn.winner !== null);
        expect(won).toBeGreaterThan(0);
        const before = mine.slice(0, won);
        expect(before.map((b) => b.t)).not.toContain('REPLAY');
        expect(before.map((b) => b.t)).not.toContain('GAME_SUMMARY');
        expect(mine.slice(won + 1).map((b) => b.t)).toContain('REPLAY');
        for (const body of before) {
          expect(JSON.stringify(body)).not.toMatch(/"(moves|devDeck|log|rng)":/);
          // Every update is that player's own view and nothing more.
          if (body.t !== 'STATE_UPDATE') continue;
          const state = states[body.d.version];
          if (state === undefined) throw new Error('unknown version');
          expect(body.d.dyn).toEqual(splitView(projectFor(state, seat)).dyn);
        }
      }
    }
  }, 60_000);

  it('takes nothing about the running game before its end', async () => {
    const phones = [phone(), phone()];
    const t = await meet(phones, { start: true });
    await t.play(10);
    const g = playedGame();
    const conn = [...inner(t.host).conns][0];
    for (const part of replayMessages(g.record.gameId, g.log)) inner(t.host).send(conn, part);
    t.network.flush();
    await t.tick(500);
    expect(replaysOf(phones)).toEqual([[], []]);
    expect(t.clients[0]?.status.get()).toBe('playing');
  });

  it('is left out, and nothing else, when the moves grow beyond all reason', async () => {
    const phones = [phone(), phone()];
    const t = await meet(phones, { start: true });
    await t.play(5);
    const { noted } = inner(t.host);
    if (noted === null) throw new Error('nothing noted');
    noted.bytes = MAX_LOG_BYTES;
    await t.play();
    expect(t.host.status.get()).toBe('ended');
    expect(t.clients[0]?.summary.get()).not.toBeNull();
    expect(replaysOf(phones)).toEqual([[], []]);
    expect(replayParts(t.received)).toEqual([]);
  });

  it('notes the moves the clock makes for a player', async () => {
    const storage = memoryStorage(parsers);
    const config = { ...presetConfig('standard', 2), turnTimer: true };
    const t = await meet([phone(), phone()], { config, storage, start: true });
    for (let i = 0; i < 12; i += 1) await t.tick(60_000);
    const engine = inner(t.host).engine;
    expect(engine.stateVersion).toBeGreaterThan(8);
    await t.host.saveNow();
    const id = (await listSavedGames(storage.saves))[0]?.gameId ?? '';
    const loaded = await loadSavedGame(storage.saves, id);
    if (!loaded.ok || loaded.game.log === undefined) throw new Error('no log');
    const { moves, players: seats } = loaded.game.log;
    expect(moves).toHaveLength(engine.stateVersion);
    const again = replay(
      engine.config,
      engine.seed,
      seats,
      moves.map(([actor, action]) => ({ actor, action })),
    );
    expect(again.ok && hashState(again.state)).toBe(hashState(engine));
  });
});

/** The host's app is closed and opened again; the others take their seats back. */
async function reopen(t: Awaited<ReturnType<typeof meet>>, storage: AppStorage) {
  const records = t.clients.map((c) => c.rejoinRecord);
  await t.host.saveNow();
  for (const c of t.clients) t.cut(c);
  const id = (await listSavedGames(storage.saves))[0]?.gameId ?? '';
  const loaded = await loadSavedGame(storage.saves, id);
  if (!loaded.ok) throw new Error(loaded.reason);
  t.host = HostSession.resume(t.hostDeps, loaded, () => storage.saves);
  for (const [i, record] of records.entries()) {
    if (record === null) throw new Error('no seat');
    await t.join(i + 1, record);
  }
  expect(t.host.status.get()).toBe('playing');
}

describe('a saved game and its replay', () => {
  it('has every move after being paused and resumed, more than once', async () => {
    const storage = memoryStorage(parsers);
    const phones = [phone(), phone(), phone()];
    const t = await meet(phones, { storage, start: true });
    await t.play(20);
    await reopen(t, storage);
    await t.play(25);
    await reopen(t, storage);
    await t.play();
    const engine = inner(t.host).engine;
    for (const [kept] of replaysOf(phones)) {
      expect(kept?.log.moves).toHaveLength(engine.stateVersion);
      if (kept !== undefined) expectWholeGame(kept.log, engine);
    }
  });

  it('plays a version-1 save to the end, without a replay', async () => {
    const storage = memoryStorage(parsers);
    const phones = [phone(), phone()];
    const t = await meet(phones, { storage, start: true });
    await t.play(15);
    await t.host.saveNow();
    const id = (await listSavedGames(storage.saves))[0]?.gameId ?? '';
    const loaded = await loadSavedGame(storage.saves, id);
    if (!loaded.ok) throw new Error(loaded.reason);
    const old = structuredClone(loaded.game) as Record<string, unknown>;
    delete old.log;
    old.formatVersion = 1;
    const packed = packSave(old as unknown as SavedGame, 'A', 1);
    expect(unpackSave(packed).ok).toBe(true);
    const record = t.clients[0]?.rejoinRecord;
    if (record === null || record === undefined) throw new Error('no seat');
    await t.host.leave();
    await storage.saves.remove(slotKey(id, 'B'));
    await storage.saves.put(packed);
    const again = await loadSavedGame(storage.saves, id);
    if (!again.ok) throw new Error(again.reason);
    t.host = HostSession.resume(t.hostDeps, again, () => storage.saves);
    await t.join(1, record);
    await t.play();
    expect(t.host.status.get()).toBe('ended');
    expect(t.clients[0]?.summary.get()).not.toBeNull();
    expect(replaysOf(phones)).toEqual([[], []]);
    expect(replayParts(t.received)).toEqual([]);
  });

  it('keeps the game when the noted moves in it are no good', async () => {
    const storage = memoryStorage(parsers);
    const t = await meet([phone(), phone()], { storage, start: true });
    await t.play(6);
    await t.host.saveNow();
    const id = (await listSavedGames(storage.saves))[0]?.gameId ?? '';
    const loaded = await loadSavedGame(storage.saves, id);
    if (!loaded.ok) throw new Error(loaded.reason);
    const odd = { ...loaded.game, log: { players: [], moves: [['s9']] } };
    const back = unpackSave(packSave(odd as unknown as SavedGame, 'A', 1));
    expect(back.ok && back.game.log).toBeUndefined();
    expect(back.ok).toBe(true);
  });
});

/** Puts finished games on a phone, as playing them would have. */
function had(p: Phone, games: readonly PlayedGame[], what: 'both' | 'record' = 'both') {
  for (const g of games) {
    p.history.games.set(g.record.gameId, g.record);
    if (what === 'both') void p.replays.add(g.log, g.record).catch(() => undefined);
  }
}

const games = (count: number, ids: string[] = [ann, bo]) =>
  Array.from({ length: count }, (_, i) => playedGame({ n: i + 1, playerIds: ids }));
const keptIds = (p: Phone) => [...p.replays.games.keys()].sort();
const idsOf = (...n: number[]) => n.map(gameId);

describe('the replay at the next meeting', () => {
  const some = games(8);
  const newest = idsOf(4, 5, 6, 7, 8);

  it('reaches a phone that missed the end of the game', async () => {
    const [a, b] = [phone(), phone()];
    const t = await meet([a, b], { start: true });
    // The last words never reach the guest: the connection died without anybody noticing.
    const guest = t.clients[0];
    if (guest === undefined) throw new Error('no guest');
    const heard = wire(guest).onText.bind(guest);
    wire(guest).onText = (text) => {
      const m = decode(text, 'host');
      if (m.ok && (m.value.t === 'GAME_SUMMARY' || m.value.t === 'REPLAY')) return;
      heard(text);
    };
    await t.play();
    const record = t.host.summary.get()?.record;
    if (record === undefined) throw new Error('no record');
    a.history.games.set(record.gameId, record);
    expect(b.replays.games.size).toBe(0);

    const next = await meet([a, b]);
    await next.tick(3_000);
    expect(b.history.games.get(record.gameId)).toEqual(record);
    expect(b.replays.games.get(record.gameId)).toEqual(a.replays.games.get(record.gameId));
  });

  it.each(['the guest', 'the host'])('is asked for by %s, the newest five only', async (who) => {
    const [a, b] = [phone(), phone()];
    const [full, without] = who === 'the guest' ? [a, b] : [b, a];
    had(full, some);
    had(without, some, 'record');
    const t = await meet([a, b]);
    await t.tick(10_000);
    expect(keptIds(without)).toEqual(newest);
    expect(without.replays.adds).toBe(REPLAYS_PER_CONNECTION);
    const asked = t.received.filter((s) => s.body.t === 'HISTORY_HAVE');
    if (who === 'the host')
      expect(asked[0]?.body).toMatchObject({ d: { wants: [...newest].reverse() } });
  });

  it('comes with games the other phone did not have, five at most', async () => {
    const [a, b] = [phone(), phone()];
    had(a, some);
    const t = await meet([a, b]);
    await t.tick(10_000);
    expect(b.history.games.size).toBe(8);
    expect(keptIds(b)).toEqual(newest);
    expect(a.replays.adds).toBe(8);
  });

  it('is not sent for games of other people, of other rules, or never asked', async () => {
    const [a, b] = [phone(), phone()];
    had(a, games(1, [ann, pid('c')]));
    const [, old] = games(2);
    if (old === undefined) throw new Error('no game');
    had(a, [{ ...old, log: { ...old.log, rulesVersion: RULES_VERSION + 1 } }]);
    const t = await meet([a, b]);
    await t.tick(5_000);
    expect(replayParts(t.received)).toEqual([]);
    expect(b.replays.games.size).toBe(0);
    // Both have it all already: nothing travels.
    const [c, d] = [phone(), phone()];
    had(c, some);
    had(d, some);
    const again = await meet([c, d]);
    await again.tick(5_000);
    expect(replayParts(again.received)).toEqual([]);
  });

  it('goes slowly enough for the host, also while a game runs', async () => {
    const long = games(5).map((g) => ({
      ...g,
      log: {
        ...g.log,
        moves: Array.from({ length: 2_000 }, (_, i) => g.log.moves[i % 40] as Move),
      },
    }));
    const [a, b] = [phone(), phone()];
    had(a, long, 'record');
    had(b, long);
    const t = await meet([a, b]);
    let count = 0;
    let most = 0;
    const host = inner(t.host);
    const heard = host.onText.bind(t.host);
    host.onText = (c, text) => {
      count += 1;
      heard(c, text);
    };
    await t.start();
    for (let s = 0; s < 20; s += 1) {
      count = 0;
      await t.tick(1_000);
      most = Math.max(most, count);
    }
    expect(most).toBeLessThanOrEqual(6);
    expect(a.replays.games.size).toBe(5);
    expect(t.host.status.get()).toBe('playing');
  });

  it('ignores a hostile phone: unasked, strange, broken and oversized parts', async () => {
    const [a, b] = [phone(), phone()];
    const [known, unknown] = [games(1), games(2)];
    had(a, known, 'record');
    had(b, known, 'record');
    const t = await meet([a, b]);
    await t.tick(500);
    const raw = (body: MessageBody) => {
      const text = encode(envelope(body, 999));
      if (!text.ok) throw new Error('not encodable');
      wire(t.clients[0] as ClientSession).link.send(text.value);
      t.network.flush();
    };
    const [g, other] = [known[0], unknown[1]];
    if (g === undefined || other === undefined) throw new Error('no games');
    for (const part of replayMessages(other.record.gameId, other.log)) raw(part);
    const long = { ...g.log, moves: Array.from({ length: 900 }, () => g.log.moves[0] as Move) };
    const parts = replayMessages(g.record.gameId, long);
    expect(parts.length).toBeGreaterThan(2);
    const [p0, p1, p2] = parts;
    if (p0 === undefined || p1 === undefined || p2 === undefined) throw new Error('short');
    wire(t.clients[0] as ClientSession).link.send('x'.repeat(100));
    raw(p1); // without a beginning
    raw(p0);
    raw(p2); // one lost
    raw(p0);
    raw(p1);
    raw(p1); // doubled, after the last chance of this collection
    await t.tick(500);
    expect(a.replays.games.size).toBe(0);
    // Beginning again and again is not rewarded for ever.
    for (let i = 0; i < 20; i += 1) raw(p0);
    raw(p2);
    for (const part of parts) raw(part);
    await t.tick(500);
    expect(a.replays.games.size).toBe(0);
    expect(t.host.status.get()).toBe('lobby');
    expect(t.clients[0]?.status.get()).toBe('lobby');
  });
});

/** 60 tiles and 30 harbours, the biggest setup there is. */
function bigMapConfig(): GameConfig {
  const tiles: string[] = [];
  for (let r = 0; r < 15; r += 1)
    for (let q = 0; q < 4; q += 1) tiles.push(`h${String(q * 2 - (r >> 1))},${String(r)}`);
  const ports: string[] = [];
  while (ports.length < 30) {
    const place = freePortPlaces({ tiles, ports })[0];
    if (place === undefined) break;
    ports.push(place);
  }
  const map = {
    id: 'm'.repeat(22),
    name: 'n'.repeat(40),
    author: 'a'.repeat(80),
    tags: Array.from({ length: 8 }, (_, i) => String(i).repeat(20)),
    ...centredShape({ tiles, ports }),
    supplies: suggestSupplies(60),
  };
  const r = applyConfigPatch(presetConfig('standard', 4), { board: { map } });
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  return r.config;
}

/** A very long game of four on the biggest map, by the real rules; nobody has to win for this. */
function longGame(count: number) {
  const config = { ...bigMapConfig(), victoryTarget: 30 };
  const seats = players(4);
  let state = createGame(config, 'long-replay-seed', seats);
  const rng = new Rng(seedToState('long-replay-moves'));
  const moves: Move[] = [];
  while (moves.length < count && state.winner === null) {
    const move = randomMove(state, rng);
    const r = applyAction(state, move.action, move.seat);
    if (!r.ok) continue;
    state = r.state;
    moves.push([move.seat, move.action]);
  }
  const log: ReplayLog = {
    rulesVersion: RULES_VERSION,
    setup: { config, seed: state.seed, players: seats },
    moves,
  };
  return { log, state };
}

/** Over the wire and into an inbox, as between two phones. */
function carry(id: string, log: ReplayLog): { sizes: number[]; log: ReplayLog | null } {
  const inbox = new ReplayInbox();
  const sizes: number[] = [];
  let out: ReplayLog | null = null;
  for (const [n, part] of replayMessages(id, log).entries()) {
    const text = encode(envelope(part, n + 1));
    if (!text.ok) throw new Error(text.error.kind);
    sizes.push(utf8ByteLength(text.value));
    const back = decode(text.value, 'client');
    if (!back.ok || back.value.t !== 'REPLAY') throw new Error('not a part');
    out = inbox.take(back.value.d);
  }
  return { sizes, log: out };
}

describe('the parts', () => {
  const g = playedGame({ players: 2 });
  const some = g.log.moves;
  const moves = (count: number) =>
    Array.from({ length: count }, (_, i) => some[i % some.length] as Move);

  it('come back as the same log, whatever its length', async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 4_000 }),
        fc.integer({ min: 0, max: 99 }),
        (n, from) => {
          const log = { ...g.log, moves: moves(n + from).slice(from) };
          const carried = carry(gameId(1), log);
          expect(carried.log).toEqual(log);
          expect(Math.max(...carried.sizes)).toBeLessThanOrEqual(12 * 1024);
        },
      ),
      { numRuns: 40 },
    );
  });

  it('are none when the game cannot fit, and always fit what is noted', () => {
    const trade = moves(1).map((): Move => [
      's0',
      {
        type: 'PROPOSE_TRADE',
        give: { brick: 19, lumber: 19, wool: 19, grain: 19 },
        want: { ore: 19 },
        to: ['s1', 's2', 's3'],
      },
    ])[0] as Move;
    const each = JSON.stringify(trade).length + 1;
    const most = Array.from({ length: Math.floor(MAX_LOG_BYTES / each) }, () => trade);
    const carried = carry(gameId(1), { ...g.log, moves: most });
    expect(carried.sizes.length).toBeLessThanOrEqual(REPLAY_MAX_PARTS);
    expect(carried.log?.moves).toHaveLength(most.length);
    const endless = Array.from({ length: MAX_MOVES * 2 }, () => trade);
    expect(replayMessages(gameId(1), { ...g.log, moves: endless })).toEqual([]);
    expect(replayMessages(gameId(1), { ...g.log, moves: [] })).toEqual([]);
  });

  it('are collected in order only, one game at a time', () => {
    const parts = replayMessages(gameId(1), { ...g.log, moves: moves(1_000) }).map((m) => m.d);
    const [a, b] = parts;
    if (a === undefined || b === undefined) throw new Error('short');
    const rest = parts.slice(2);
    const last = (list: typeof parts) => {
      const inbox = new ReplayInbox();
      return list.map((p) => inbox.take(p)).at(-1) ?? null;
    };
    expect(last(parts)).not.toBeNull();
    expect(last([a, ...rest])).toBeNull();
    expect(last([a, b, b, ...rest])).toBeNull();
    expect(last([b, a, ...rest])).toBeNull();
    expect(last([a, { ...b, gameId: gameId(2) }, ...rest])).toBeNull();
    expect(last([a, { ...b, rulesVersion: 99 }, ...rest])).toBeNull();
    expect(last([a, { ...b, parts: parts.length + 1 }, ...rest])).toBeNull();
  });

  it('of a very long game of four on sixty tiles stay small, and so does its save', async () => {
    const { log, state } = longGame(2_500);
    const carried = carry(gameId(1), log);
    expect(carried.log).toEqual(log);
    expect(Math.max(...carried.sizes)).toBeLessThan(MAX_MESSAGE_BYTES);

    const storage = memoryStorage(parsers);
    const t = await meet([phone(), phone(), phone(), phone()], {
      config: bigMapConfig(),
      storage,
      start: true,
    });
    await t.play(8);
    await t.host.saveNow();
    const id = (await listSavedGames(storage.saves))[0]?.gameId ?? '';
    const loaded = await loadSavedGame(storage.saves, id);
    if (!loaded.ok) throw new Error(loaded.reason);
    const save: SavedGame = {
      ...loaded.game,
      state,
      log: { players: log.setup.players, moves: log.moves },
    };
    const time = <T>(run: () => T): [T, number] => {
      const from = performance.now();
      const out = run();
      return [out, performance.now() - from];
    };
    const [packed, packing] = time(() => packSave(save, 'A', 1));
    const [bare, without] = time(() => packSave({ ...save, log: undefined }, 'A', 1));
    const [, unpacking] = time(() => unpackSave(packed));
    expect(packed.payload.length).toBeLessThan(2_000_000);
    expect(bare.payload.length + MAX_LOG_BYTES).toBeLessThan(2_000_000);
    process.stdout.write(
      `${String(log.moves.length)} moves: ${String(carried.sizes.length)} parts, largest ${String(Math.max(...carried.sizes))} B, ` +
        `first ${String(carried.sizes[0])} B, save ${String(packed.payload.length)} chars (${String(bare.payload.length)} without), ` +
        `pack ${packing.toFixed(1)} ms (${without.toFixed(1)} without), unpack ${unpacking.toFixed(1)} ms\n`,
    );
  }, 120_000);
});
