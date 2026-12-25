import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import * as fc from 'fast-check';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildReplay, hashState, type GameRecord } from '../../src/engine';
import {
  memoryStorage,
  openStorage,
  type AppStorage,
  type ReplayLimit,
} from '../../src/persistence';
import { textPacker } from '../../src/platform/pack-text';
import type { TextPacker } from '../../src/stores/replay-store';
import { COMPUTER_PLAYERS } from '../../src/session';
import { gameId } from '../kit/record-kit';
import { playedGame, storedGame } from '../kit/replay-kit';
import { parsers } from '../kit/storage-kit';

const game = playedGame({ target: 3 });
const noPacking: TextPacker = {
  pack: () => Promise.resolve(null),
  unpack: () => Promise.resolve(null),
};

/** The same game under another number: a day later for every number. */
function numbered(n: number): GameRecord {
  return {
    ...game.record,
    gameId: gameId(n),
    finishedAt: game.record.finishedAt + (n - 1) * 86_400_000,
  };
}
/** The same against the computer. */
function againstComputer(n: number): GameRecord {
  const record = numbered(n);
  const players = record.players.map((p, i) =>
    i === 1 ? { ...p, playerId: COMPUTER_PLAYERS.sharp } : p,
  );
  return { ...record, players };
}
const ids = (list: readonly { gameId: string }[]) => list.map((g) => g.gameId);

async function freshStore() {
  vi.resetModules();
  return import('../../src/stores');
}

async function openApp(storage: AppStorage, packer: TextPacker = textPacker) {
  const { useReplayStore, useHistoryStore } = await freshStore();
  await useReplayStore.getState().load(storage, packer);
  const state = () => useReplayStore.getState();
  return {
    state,
    history: useHistoryStore,
    add: (n: number) => state().add(game.log, numbered(n)),
    addComputer: (n: number) => state().add(game.log, againstComputer(n)),
    /** Waits for everything that is queued. */
    settle: () => state().open('nothing'),
    shown: () => ids(state().games),
  };
}

async function stored(storage: AppStorage) {
  return { heads: await storage.replays.keys(), data: await storage.replayData.keys() };
}

/** A phone with room for only so many replays. */
function small(storage: AppStorage, room: number, name = 'QuotaExceededError'): AppStorage {
  const { replayData } = storage;
  return {
    ...storage,
    replayData: {
      ...replayData,
      put: async (...values) => {
        if ((await replayData.keys()).length >= room) throw new DOMException('no', name);
        await replayData.put(...values);
      },
    },
  };
}

let storage: AppStorage;
beforeEach(() => {
  storage = memoryStorage(parsers);
});

describe('keeping a finished game', () => {
  it('has a game of four again after a restart, and gives its moves on', async () => {
    indexedDB = new IDBFactory();
    const four = playedGame({ n: 7, players: 4, target: 4 });
    const app = await openApp(await openStorage(parsers));
    await app.state().add(four.log, four.record);
    const again = await openApp(await openStorage(parsers));
    expect(again.state().durable).toBe(true);
    expect(again.state().games[0]).toMatchObject({
      gameId: four.record.gameId,
      winner: four.record.winner,
      moves: four.log.moves.length,
    });
    expect((await (await openStorage(parsers)).replayData.get(four.record.gameId))?.format).toBe(
      'deflate',
    );
    const opened = await again.state().open(four.record.gameId);
    expect(hashState(opened)).toBe(hashState(four.replay));
    const log = await again.state().log(four.record.gameId);
    expect(log).toEqual(four.log);
    expect(log && buildReplay(four.record.gameId, log)).toEqual(four.replay);
  });

  it('keeps plain text where the browser cannot pack', async () => {
    const app = await openApp(storage, noPacking);
    await app.add(1);
    expect((await storage.replayData.get(gameId(1)))?.format).toBe('text');
    expect((await app.state().open(gameId(1)))?.moves).toHaveLength(game.log.moves.length);
  });

  it('keeps what is asked for while the storage is still opening', async () => {
    await storage.settings.put({
      key: 'replays',
      saving: true,
      limit: 10,
      look: 'cards',
      gone: [gameId(2)],
    });
    const { useReplayStore } = await freshStore();
    const added = useReplayStore.getState().add(game.log, numbered(1));
    const refused = useReplayStore.getState().add(game.log, numbered(2));
    const wanted = useReplayStore.getState().wants([gameId(1), gameId(2), gameId(3)]);
    useReplayStore.getState().setLook('list');
    useReplayStore.getState().rename(gameId(1), 'early');
    await useReplayStore.getState().load(storage, textPacker);
    await Promise.all([added, refused]);
    expect(await wanted).toEqual([gameId(3)]);
    await useReplayStore.getState().open(gameId(1));
    const state = useReplayStore.getState();
    expect([state.look, state.limit, ids(state.games)]).toEqual(['list', 10, [gameId(1)]]);
    expect(await storage.replays.get(gameId(1))).toMatchObject({ name: 'early', kept: true });
    expect(await storage.settings.get('replays')).toMatchObject({ look: 'list', limit: 10 });
  });

  it('does not keep the session waiting for a storage that never opens', async () => {
    const { useReplayStore } = await freshStore();
    vi.useFakeTimers();
    const all = Promise.all([
      useReplayStore.getState().add(game.log, numbered(1)),
      useReplayStore.getState().wants([gameId(1)]),
      useReplayStore.getState().log(gameId(1)),
    ]);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(await all).toEqual([undefined, [], null]);
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('refuses a game that is not the one in the record', async () => {
    const app = await openApp(storage);
    const record = numbered(1);
    const [first, ...others] = record.players;
    if (!first) throw new Error('no player');
    const other = record.winner === 's0' ? 's1' : 's0';
    for (const wrong of [
      { ...record, winner: other } as GameRecord,
      { ...record, players: [{ ...first, points: first.points + 1 }, ...others] },
      { ...record, players: [{ ...first, name: 'Eve' }, ...others] },
      { ...record, players: others },
    ])
      await app.state().add(game.log, wrong);
    await app.state().add({ ...game.log, moves: game.log.moves.slice(0, -1) }, record);
    expect(await stored(storage)).toEqual({ heads: [], data: [] });
    await app.add(1);
    expect(app.shown()).toEqual([gameId(1)]);
  });

  it('keeps nothing when saving is off, and remembers that', async () => {
    const app = await openApp(storage);
    app.state().setSaving(false);
    await app.add(1);
    expect(await app.state().wants([gameId(1)])).toEqual([]);
    expect(await stored(storage)).toEqual({ heads: [], data: [] });
    expect((await openApp(storage)).state().saving).toBe(false);
  });

  it('gives null for a damaged game, and leaves it', async () => {
    const { head, data } = storedGame(game);
    const wrong = (text: string) => ({ ...data, data: text, hash: hashState(text) });
    const app = await openApp(storage);
    await storage.replays.put(head);
    for (const bad of [
      { ...data, hash: 'x' },
      wrong('not json'),
      wrong('{"schema":1}'),
      { ...data, format: 'deflate' as const, data: new Uint8Array([1, 2, 3]) },
    ]) {
      await storage.replayData.put(bad);
      expect(await app.state().open(head.gameId)).toBeNull();
      expect(await app.state().log(head.gameId)).toBeNull();
    }
    expect(await storage.replays.keys()).toEqual([head.gameId]);
  });

  it('still shows a game that the rules can no longer play again', async () => {
    const changed = { ...game.replay, rulesVersion: 99, seed: 'another-seed-altogether' };
    const { head, data } = storedGame({ ...game, replay: changed });
    await storage.replays.put(head);
    await storage.replayData.put(data);
    const app = await openApp(storage);
    expect((await app.state().open(head.gameId))?.rulesVersion).toBe(99);
    expect(await app.state().log(head.gameId)).toBeNull();
  });

  it('tidies half a game away at the start, and nothing else', async () => {
    const one = storedGame(game);
    const two = storedGame({ ...game, record: numbered(2) });
    await storage.replays.put(one.head, two.head);
    await storage.replayData.put(one.data, { ...one.data, gameId: gameId(3) });
    const app = await openApp(storage);
    expect(app.shown()).toEqual([gameId(1)]);
    expect(await stored(storage)).toEqual({ heads: [gameId(1)], data: [gameId(1)] });
  });
});

describe('a full phone', () => {
  it('lets the oldest game go that is not kept', async () => {
    const app = await openApp(small(storage, 3));
    for (const n of [1, 2, 3]) await app.add(n);
    app.state().setKept(gameId(1), true);
    await app.add(4);
    expect(app.shown()).toEqual([4, 3, 1].map(gameId));
    expect(app.state().full).toBe(false);
    expect(await stored(storage)).toEqual({
      heads: [1, 3, 4].map(gameId),
      data: [1, 3, 4].map(gameId),
    });
    expect(await app.state().wants([gameId(2)])).toEqual([]);
  });

  it('says so when only kept games are left, until there is room', async () => {
    const app = await openApp(small(storage, 1));
    await app.add(1);
    app.state().setKept(gameId(1), true);
    await app.add(2);
    expect([app.state().full, app.shown()]).toEqual([true, [gameId(1)]]);
    expect(await stored(storage)).toEqual({ heads: [gameId(1)], data: [gameId(1)] });
    await app.state().remove(gameId(1));
    expect(app.state().full).toBe(false);
    await app.add(2);
    expect(app.shown()).toEqual([gameId(2)]);
  });

  it('deletes nothing for a failure that is not about room', async () => {
    await (await openApp(storage)).add(1);
    const app = await openApp(small(storage, 1, 'UnknownError'));
    await app.add(2);
    expect([app.state().full, app.shown()]).toEqual([false, [gameId(1)]]);
    expect(await stored(storage)).toEqual({ heads: [gameId(1)], data: [gameId(1)] });
  });

  it('leaves no data behind when the head does not fit', async () => {
    const no = () => Promise.reject(new DOMException('no', 'QuotaExceededError'));
    const app = await openApp({ ...storage, replays: { ...storage.replays, put: no } });
    await app.add(1);
    expect(app.state().full).toBe(true);
    expect(await stored(storage)).toEqual({ heads: [], data: [] });
  });
});

describe('the limit, names and deleting', () => {
  async function full(app: Awaited<ReturnType<typeof openApp>>, count: number) {
    for (let n = 1; n <= count; n += 1) await app.add(n);
  }

  it('pushes out the oldest beyond the limit, kept games aside', async () => {
    const app = await openApp(storage);
    app.state().setKept('x', true);
    await app.state().setLimit(10);
    await app.add(1);
    app.state().rename(gameId(1), '  The long one  ');
    await full(app, 12);
    expect(app.shown()).toEqual([12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 1].map(gameId));
    expect(app.state().games.at(-1)).toMatchObject({ name: 'The long one', kept: true });
    expect((await stored(storage)).data).toHaveLength(11);
    // Pushed out, so neither asked for again nor taken.
    await app.add(2);
    expect(app.shown()).toHaveLength(11);
  });

  it('counts games against the computer apart, also after a restart', async () => {
    const app = await openApp(storage);
    await app.state().setLimit(10);
    await app.add(1);
    for (let n = 2; n <= 13; n += 1) await app.addComputer(n);
    // Two of twelve have gone, and the older game with people is still there.
    expect(app.shown()).toEqual([13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 1].map(gameId));
    const again = await openApp(storage);
    again.history.setState({ games: Array.from({ length: 12 }, (_, i) => againstComputer(i + 2)) });
    await again.add(14);
    expect(again.shown()).toHaveLength(12);
    for (let n = 15; n <= 23; n += 1) await again.add(n);
    expect(again.shown()).toHaveLength(20);
    expect(again.shown()).not.toContain(gameId(1));
    expect(again.shown()).toContain(gameId(4));
  });

  it('lets the computer games go first on a full phone, and never a game with people for one', async () => {
    const app = await openApp(small(storage, 2));
    await app.add(1);
    await app.addComputer(3);
    await app.add(2);
    expect(app.shown()).toEqual([2, 1].map(gameId));
    await app.addComputer(4);
    expect(app.shown()).toEqual([2, 1].map(gameId));
    expect(app.state().full).toBe(true);
  });

  it('does not ask for or take an old game that would go at once', async () => {
    const app = await openApp(storage);
    await app.state().setLimit(10);
    for (let n = 11; n <= 19; n += 1) await app.add(n);
    await app.history.getState().add([numbered(1), numbered(2), numbered(30)]);
    // Room for one more; a game without a record counts as new.
    expect(await app.state().wants([1, 2, 30].map(gameId))).toEqual([gameId(30)]);
    expect(await app.state().wants([1, 2].map(gameId))).toEqual([gameId(2)]);
    expect(await app.state().wants([40, 40, 2].map(gameId))).toEqual([gameId(40)]);
    await app.add(20);
    await app.add(1);
    expect(app.shown()).toHaveLength(10);
    // Not remembered as thrown away: with a higher limit it is wanted.
    await app.state().setLimit(25);
    expect(await app.state().wants([gameId(1)])).toEqual([gameId(1)]);
  });

  it('counts and deletes when the limit is lowered, not when a game is let go', async () => {
    const app = await openApp(storage);
    await full(app, 12);
    app.state().setKept(gameId(1), true);
    expect(app.state().tooMany(10)).toBe(1);
    expect(app.state().tooMany(null)).toBe(0);
    await app.state().setLimit(10);
    expect(app.shown()).not.toContain(gameId(2));
    app.state().setKept(gameId(1), false);
    await app.settle();
    expect(app.shown()).toHaveLength(11);
    expect((await openApp(storage)).shown()).toHaveLength(11);
  });

  it('brings a deleted game back exactly', async () => {
    const app = await openApp(storage);
    await full(app, 2);
    app.state().rename(gameId(1), 'n'.repeat(60));
    const other = app.state().games[0];
    await app.settle();
    const before = [await storage.replays.get(gameId(1)), await storage.replayData.get(gameId(1))];
    const undo = await app.state().remove(gameId(1));
    expect(before[0]).toMatchObject({ name: 'n'.repeat(40) });
    expect(app.state().games[0]).toBe(other);
    expect(await stored(storage)).toEqual({ heads: [gameId(2)], data: [gameId(2)] });
    expect(await app.state().wants([gameId(1)])).toEqual([]);
    undo();
    expect(app.shown()).toEqual([2, 1].map(gameId));
    await app.settle();
    expect([await storage.replays.get(gameId(1)), await storage.replayData.get(gameId(1))]).toEqual(
      before,
    );
    expect((await storage.settings.get('replays'))?.gone).toEqual([]);
    app.state().rename(gameId(1), '');
    await app.settle();
    expect(await storage.replays.get(gameId(1))).toMatchObject({ name: '', kept: true });
  });

  it('remembers no more than 300 thrown away games', async () => {
    const gone = Array.from({ length: 300 }, (_, i) => gameId(1000 + i));
    await storage.settings.put({ key: 'replays', saving: true, limit: 25, look: 'cards', gone });
    const app = await openApp(storage);
    await app.add(1);
    await app.state().remove(gameId(1));
    expect((await storage.settings.get('replays'))?.gone).toEqual([...gone.slice(1), gameId(1)]);
  });

  it('stays in order through anything that is done with it', async () => {
    type Op =
      | { do: 'add' | 'keep' | 'unkeep' | 'remove'; n: number }
      | { do: 'rename'; n: number; name: string }
      | { do: 'limit'; limit: ReplayLimit }
      | { do: 'undo' };
    const n = fc.integer({ min: 1, max: 30 });
    const op: fc.Arbitrary<Op> = fc.oneof(
      { weight: 8, arbitrary: fc.record({ do: fc.constant('add' as const), n }) },
      fc.record({ do: fc.constantFrom('keep' as const, 'unkeep' as const, 'remove' as const), n }),
      fc.record({ do: fc.constant('rename' as const), n, name: fc.constantFrom('', 'a', ' b ') }),
      fc.record({
        do: fc.constant('limit' as const),
        limit: fc.constantFrom<ReplayLimit>(10, 25, 50, null),
      }),
      fc.record({ do: fc.constant('undo' as const) }),
    );
    await fc.assert(
      fc.property(fc.array(op, { minLength: 20, maxLength: 60 }), async (ops) => {
        storage = memoryStorage(parsers);
        const app = await openApp(storage, noPacking);
        await app.state().setLimit(10);
        const kept = new Set<string>();
        const undos: { id: string; kept: boolean; undo: () => void }[] = [];
        for (const o of ops) {
          const id = 'n' in o ? gameId(o.n) : '';
          const here = app.shown().includes(id);
          if (o.do === 'add') {
            await app.add(o.n);
          } else if (o.do === 'keep' || o.do === 'unkeep') {
            app.state().setKept(id, o.do === 'keep');
            if (here && o.do === 'keep') kept.add(id);
            else kept.delete(id);
          } else if (o.do === 'rename') {
            app.state().rename(id, o.name);
            if (here && o.name.trim() !== '') kept.add(id);
          } else if (o.do === 'remove' && here) {
            undos.push({ id, kept: kept.has(id), undo: await app.state().remove(id) });
            kept.delete(id);
          } else if (o.do === 'limit') {
            await app.state().setLimit(o.limit);
          } else if (o.do === 'undo') {
            const last = undos.pop();
            last?.undo();
            if (last?.kept) kept.add(last.id);
          }
          await app.settle();
          const { games, limit } = app.state();
          for (const k of kept) expect(app.shown()).toContain(k);
          if (o.do === 'limit' || (o.do === 'add' && !here && app.shown().includes(id)))
            expect(games.filter((g) => !g.kept).length).toBeLessThanOrEqual(limit ?? Infinity);
          expect(games.map((g) => g.finishedAt)).toEqual(
            games.map((g) => g.finishedAt).sort((a, b) => b - a),
          );
          const sorted = [...app.shown()].sort();
          expect(await stored(storage)).toEqual({ heads: sorted, data: sorted });
          expect([...(await storage.replays.all())].reverse()).toEqual(games);
          const settings = await storage.settings.get('replays');
          expect(settings).toMatchObject({ limit, saving: true, look: 'cards' });
          for (const g of settings?.gone ?? []) expect(app.shown()).not.toContain(g);
        }
      }),
      { numRuns: 25 },
    );
  }, 60_000);
});
