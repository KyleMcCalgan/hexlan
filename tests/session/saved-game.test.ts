import * as fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';
import {
  RULES_VERSION,
  applyAction,
  createGame,
  finishStats,
  hashState,
  presetConfig,
  projectFor,
  recordStats,
  startStats,
  type GameEvent,
  type GameRecord,
  type GameState,
  type SeatId,
} from '../../src/engine';
import { Rng, seedToState } from '../../src/engine/rng';
import { boost, randomMove } from '../../src/engine/testing/bot';
import {
  edit,
  giveHand,
  placeBuilding,
  players,
  runSetup,
  spread,
} from '../../src/engine/testing/kit';
import { memoryStorage, type AppStorage, type StoredSave } from '../../src/persistence';
import { CLASSIC_PAINT, createLobby } from '../../src/protocol';
import { ClientSession, HostSession, createLocalTable } from '../../src/session';
import { GameSaver } from '../../src/session/game-saver';
import {
  MAX_UNFINISHED,
  SAVE_FORMAT_VERSION,
  listSavedGames,
  loadSavedGame,
  packSave,
  removeSavedGame,
  slotKey,
  unpackSave,
  type SavedGame,
} from '../../src/session/saved-game';
import { gameRecord } from '../kit/record-kit';
import { SessionClock, makeDepsFactory } from '../kit/session-kit';
import { parsers } from '../kit/storage-kit';

const IDS = ['player-host-000000000000', 'player-bo-00000000000000', 'player-cy-00000000000000'];
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

/** A started game whose host saves to `storage`. The clock is shared, as if both phones stood on one table. */
async function table(options: { players?: string[]; ids?: string[]; storage?: AppStorage } = {}) {
  const names = options.players ?? ['Bo'];
  const storage = options.storage ?? memoryStorage(parsers);
  const clock = new SessionClock();
  let deps: ReturnType<ReturnType<typeof makeDepsFactory>> | undefined;
  const t = await createLocalTable({
    players: names,
    ...(options.ids === undefined ? {} : { playerIds: options.ids }),
    config: {
      ...presetConfig('standard', (names.length + 1) as 2 | 3),
      seatOrderMode: 'lobby',
    },
    saves: () => storage.saves,
    makeDeps: (hub) => (deps = makeDepsFactory(clock)(hub)),
  });
  if (deps === undefined) throw new Error('no deps');
  for (const c of t.clients) await c.setReady(true);
  t.network.flush();
  await t.host.setReady(true);
  expect(await t.host.start()).toEqual({ ok: true });
  t.network.flush();
  const tick = async (ms: number) => {
    for (let at = 0; at < ms; at += 100) {
      clock.advance(100, () => {
        t.network.flush();
      });
      t.network.flush();
    }
    await settle();
  };
  return { ...t, deps, clock, storage, tick };
}
type Started = Awaited<ReturnType<typeof table>>;

const inner = (host: HostSession) => host as unknown as { engine: GameState };
const gameIdOf = async (s: AppStorage) => (await listSavedGames(s.saves))[0]?.gameId ?? '';
/** What the seats see of the game, apart from the clock. */
const seen = (state: GameState) => hashState(state);

/** The app of the host closes without a word, and is opened again. */
async function reopen(t: Started): Promise<HostSession> {
  const loaded = await loadSavedGame(t.storage.saves, await gameIdOf(t.storage));
  if (!loaded.ok) throw new Error(loaded.reason);
  return HostSession.resume(t.deps, loaded, () => t.storage.saves);
}

async function comeBack(
  t: Started,
  host: HostSession,
  seat: SeatId,
  as: { rejoin?: { sessionId: string; seatToken: string }; playerId?: string } = {},
) {
  const pairing = await host.reconnectSeat(seat);
  if (!pairing.ok) throw new Error('no code');
  const joined = await ClientSession.join(t.deps, {
    offerText: pairing.handle.offerText,
    name: 'Whoever',
    ...as,
  });
  if (!joined.ok) throw new Error('no answer');
  await pairing.handle.submitAnswer(joined.session.answerText);
  t.network.flush();
  return joined.session;
}

const setupMove = async (host: HostSession) => {
  const vertex = host.hints.get()?.settlementVertices[0];
  if (vertex === undefined) throw new Error('not the host');
  return host.act({ type: 'SETUP_PLACE_SETTLEMENT', vertex });
};

/** A saved game around any state, for tests that need no session. */
function around(state: GameState, stats = startStats(state)): SavedGame {
  const made = createLobby({ sessionId: 's'.repeat(22), hostName: 'P0', config: state.config });
  if (!made.ok) throw new Error('no lobby');
  return {
    formatVersion: SAVE_FORMAT_VERSION,
    rulesVersion: RULES_VERSION,
    appVersion: 'test',
    gameId: 'g'.repeat(22),
    lobby: {
      ...made.host.lobby,
      seats: made.host.lobby.seats.map((s, i) => ({
        ...s,
        name: `P${String(i)}`,
        colour: (['c1', 'c2', 'c3', 'c4'] as const)[i] ?? 'c1',
        state: 'connected',
      })),
    },
    tokens: Object.fromEntries(
      state.seatOrder.filter((s) => s !== 's0').map((s) => [s, s.padEnd(22, 't')]),
    ),
    state,
    stats,
    playedMs: 0,
    turnLeftMs: null,
  };
}

describe('the saved game', () => {
  it('goes on exactly like the game that was never interrupted, from any point', async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 1_000_000 }),
        fc.constantFrom(2, 3, 4),
        fc.integer({ min: 2, max: 25 }),
        (seed, count, every) => {
          const play = (interrupted: boolean) => {
            const rng = new Rng(seedToState(`moves-${String(seed)}`));
            const config = { ...presetConfig('standard', count), victoryTarget: 6 };
            let state = createGame(config, `save-${String(seed)}`, players(count));
            let stats = startStats(state);
            const events: GameEvent[] = [];
            for (let i = 0; i < 350 && state.winner === null; i += 1) {
              if (state.turn.phase === 'MAIN' && i % 9 === 0) state = boost(state, rng);
              if (interrupted && i % every === 0) {
                const back = unpackSave(packSave(around(state, stats), 'A', 1));
                if (!back.ok) throw new Error(`${back.reason} at ${String(i)}`);
                expect(back.game.state).toEqual(state);
                ({ state, stats } = back.game);
              }
              const move = randomMove(state, rng);
              const r = applyAction(state, move.action, move.seat);
              if (!r.ok) continue;
              state = r.state;
              stats = recordStats(stats, state, r.events);
              events.push(...r.events);
            }
            return { state, events, stats: finishStats(stats, state) };
          };
          expect(play(true)).toEqual(play(false));
        },
      ),
      { numRuns: 15 },
    );
  });

  const state = runSetup(createGame(presetConfig('standard', 3), 'saved-game-seed', players(3)));
  const repack = (change: (raw: Record<string, unknown>) => void): StoredSave => {
    const raw = JSON.parse(JSON.stringify(around(state))) as Record<string, unknown>;
    change(raw);
    return packSave(raw as unknown as SavedGame, 'A', 1);
  };

  it('refuses a changed text, a changed state, a finished game and seats that do not fit', () => {
    const good = packSave(around(state), 'A', 1);
    expect(unpackSave(good).ok).toBe(true);
    const damaged = { ok: false, reason: 'damaged' };
    expect(unpackSave({ ...good, payload: good.payload.slice(0, -40) })).toEqual(damaged);
    expect(unpackSave({ ...good, gameId: 'x'.repeat(22) })).toEqual(damaged);
    const inState = (change: (s: GameState) => void) =>
      repack((raw) => {
        change(raw.state as GameState);
      });
    // Cards from nowhere pass the shape, not the invariants.
    expect(unpackSave(inState((s) => (s.bank.ore += 1)))).toEqual(damaged);
    expect(unpackSave(inState((s) => delete s.seats.s1))).toEqual(damaged);
    expect(unpackSave(inState((s) => (s.winner = 's0')))).toEqual(damaged);
    expect(unpackSave(repack((raw) => (raw.tokens = {})))).toEqual(damaged);
    expect(unpackSave(repack((raw) => (raw.extra = 1)))).toEqual(damaged);
  });

  it('opens games from before players chose their colours, with the colour of each shape', async () => {
    const old = repack((raw) => {
      for (const seat of (raw.lobby as { seats: Record<string, unknown>[] }).seats)
        delete seat.paint;
    });
    const back = unpackSave(old);
    if (!back.ok) throw new Error(back.reason);
    expect(back.game.lobby.seats.every((s) => s.paint === undefined)).toBe(true);
    const storage = memoryStorage(parsers);
    await storage.saves.put(old);
    const [listed] = await listSavedGames(storage.saves);
    expect(listed?.players.map((p) => p.paint)).toEqual([
      CLASSIC_PAINT.c1,
      CLASSIC_PAINT.c2,
      CLASSIC_PAINT.c3,
    ]);
  });

  it('says that another version wrote it, whatever else has changed since', () => {
    for (const key of ['rulesVersion', 'formatVersion'])
      expect(
        unpackSave(
          repack((raw) => {
            raw[key] = 99;
            raw.state = 'a shape of the future';
          }),
        ),
      ).toEqual({ ok: false, reason: 'old' });
  });
});

describe('the slots', () => {
  it('takes turns, and falls back to the other when the newest is torn', async () => {
    const t = await table();
    await t.tick(400);
    const id = await gameIdOf(t.storage);
    expect((await t.storage.saves.all()).map((s) => s.key)).toEqual([slotKey(id, 'A')]);
    await setupMove(t.host);
    await t.tick(400);
    const [a, b] = await t.storage.saves.all();
    if (a === undefined || b === undefined) throw new Error('one slot only');
    expect([a.stateVersion, b.stateVersion]).toEqual([0, 1]);

    await t.storage.saves.put({ ...b, payload: b.payload.slice(0, 500) });
    const back = await loadSavedGame(t.storage.saves, id);
    expect(back).toMatchObject({ ok: true, slot: 'A', game: { state: { stateVersion: 0 } } });
    // The next write goes over the torn one, not over the good one.
    const host = await reopen(t);
    await comeBack(t, host, 's1');
    await setupMove(host);
    await host.saveNow();
    expect(await t.storage.saves.get(slotKey(id, 'A'))).toEqual(a);
    expect(await loadSavedGame(t.storage.saves, id)).toMatchObject({ ok: true, slot: 'B' });

    await t.storage.saves.put({ ...a, hash: 'no' }, { ...b, hash: 'no' });
    expect(await loadSavedGame(t.storage.saves, id)).toEqual({ ok: false, reason: 'damaged' });
    expect(await listSavedGames(t.storage.saves)).toMatchObject([{ problem: 'damaged' }]);
  });

  it('waits 250 ms for more, never longer than 2 s, and writes one at a time', async () => {
    const clock = new SessionClock();
    const waiting: (() => void)[] = [];
    const put = vi.fn(() => new Promise<void>((done) => waiting.push(done)));
    const saver = new GameSaver({
      gameId: 'g'.repeat(22),
      saves: () => ({ ...memoryStorage(parsers).saves, put }),
      game: () => around(runSetup(createGame(presetConfig('standard', 2), 'slots', players(2)))),
      timers: clock,
      now: () => clock.now,
      wallClock: () => clock.now,
      slot: 'A',
    });
    saver.changed();
    clock.advance(240);
    expect(put).toHaveBeenCalledTimes(0);
    for (let i = 0; i < 20; i += 1) {
      saver.changed();
      clock.advance(100);
    }
    expect(put).toHaveBeenCalledTimes(1);
    // While it is being written, everything new waits for one more write.
    saver.changed();
    void saver.flush();
    saver.changed();
    void saver.flush();
    expect(put).toHaveBeenCalledTimes(1);
    waiting.shift()?.();
    await settle();
    expect(put).toHaveBeenCalledTimes(2);
    waiting.shift()?.();
    await saver.flush();
    expect(put).toHaveBeenCalledTimes(2);
  });

  it('never lets a failing storage disturb the game, and always leaves a good save', async () => {
    await fc.assert(
      fc.property(
        fc.array(fc.constantFrom('ok', 'before', 'after', 'throw'), {
          minLength: 12,
          maxLength: 12,
        }),
        async (plan) => {
          const storage = memoryStorage(parsers);
          const real = storage.saves.put.bind(storage.saves);
          let n = 0;
          let saved = -1;
          storage.saves.put = (...values) => {
            const how = plan[n++ % plan.length];
            if (how === 'throw') throw new Error('closed');
            if (how === 'before') return Promise.reject(new Error('full'));
            saved = values[0]?.stateVersion ?? saved;
            return real(...values).then(() => {
              if (how === 'after') throw new Error('interrupted');
            });
          };
          const t = await table({ storage });
          for (let i = 0; i < 8; i += 1) {
            const side = t.host.hints.get()?.myTurn === true ? t.host : t.clients[0];
            const hints = side?.hints.get();
            const vertex = hints?.settlementVertices[0];
            const edge = hints?.roadEdges[0];
            const act = side?.act(
              vertex === undefined
                ? { type: 'SETUP_PLACE_ROAD', edge: edge ?? '' }
                : { type: 'SETUP_PLACE_SETTLEMENT', vertex },
            );
            t.network.flush();
            expect(await act).toMatchObject({ ok: true });
            await t.host.saveNow();
            const back = await loadSavedGame(storage.saves, await gameIdOf(storage));
            if (saved >= 0)
              expect(back).toMatchObject({ ok: true, game: { state: { stateVersion: saved } } });
          }
        },
      ),
      { numRuns: 20 },
    );
  });

  it('keeps the newest unfinished games, and can bring back one that was thrown away', async () => {
    const storage = memoryStorage(parsers);
    const ids: string[] = [];
    for (let i = 0; i < MAX_UNFINISHED + 2; i += 1) {
      const t = await table({ storage });
      await t.tick(400);
      // Each table has a clock of its own that starts at the same time.
      const mine = (await storage.saves.all()).filter((s) => !ids.includes(s.gameId));
      await storage.saves.put(...mine.map((s) => ({ ...s, savedAt: 1_000 + i })));
      ids.push(mine[0]?.gameId ?? '');
    }
    const list = async () => (await listSavedGames(storage.saves)).map((g) => g.gameId);
    const kept = ids.slice(-MAX_UNFINISHED).reverse();
    expect(await list()).toEqual(kept);
    const gone = await removeSavedGame(storage.saves, kept[1] ?? '');
    expect(await list()).toEqual(kept.filter((_, i) => i !== 1));
    await storage.saves.put(...gone);
    expect(await list()).toEqual(kept);
  });
});

describe('resuming', () => {
  it('starts paused with everybody else away; the stored token brings a player back', async () => {
    const t = await table({ players: ['Bo', 'Cy'], ids: IDS });
    const [bo, cy] = t.clients.map((c) => ({
      sessionId: c.rejoinRecord?.sessionId ?? '',
      seatToken: c.rejoinRecord?.seatToken ?? '',
    }));
    if (bo === undefined || cy === undefined) throw new Error('two players');
    await setupMove(t.host);
    await t.tick(400);
    const before = seen(inner(t.host).engine);

    const host = await reopen(t);
    expect(host.status.get()).toBe('paused');
    expect(host.pausedSeats.get()).toEqual(['s1', 's2']);
    expect(seen(inner(host).engine)).toBe(before);
    expect(host.game.get()).toEqual(t.host.game.get());
    expect(await host.act({ type: 'ROLL_DICE' })).toEqual({ ok: false, reason: 'GAME_PAUSED' });

    const first = await comeBack(t, host, 's1', { rejoin: bo });
    expect(first.status.get()).toBe('paused');
    const second = await comeBack(t, host, 's2', { rejoin: cy });
    for (const [side, seat] of [
      [host, 's0'],
      [first, 's1'],
      [second, 's2'],
    ] as const) {
      expect(side.status.get()).toBe('playing');
      expect(side.game.get()).toEqual(projectFor(inner(host).engine, seat));
    }
    expect(host.connection.get()).toBe('ok');
    const edge = host.hints.get()?.roadEdges[0] ?? '';
    expect(await host.act({ type: 'SETUP_PLACE_ROAD', edge })).toMatchObject({ ok: true });
    t.network.flush();
    expect(second.game.get()?.pieces.roads).toEqual({ [edge]: 's0' });
  });

  it('lets a phone without its token in when it is the same player', async () => {
    const t = await table({ ids: IDS });
    await t.tick(400);
    const back = await comeBack(t, await reopen(t), 's1', { playerId: IDS[1] ?? '' });
    expect(back.status.get()).toBe('playing');
    expect(back.mySeat.get()).toBe('s1');
    expect(back.rejoinRecord?.seatToken).toBe(t.clients[0]?.rejoinRecord?.seatToken);
  });

  it.each([
    ['a new id', { playerId: 'player-new-0000000000000' }],
    ['no id', {}],
  ])('lets the phone the host has scanned in when it has lost everything: %s', async (_, as) => {
    const t = await table({ ids: IDS });
    await t.tick(400);
    const host = await reopen(t);
    const back = await comeBack(t, host, 's1', as);
    expect(back.status.get()).toBe('playing');
    // The seat stays the old player's, so the game still counts for them.
    expect(back.lobby.get()?.seats[1]?.playerId).toBe(IDS[1]);
  });

  it('refuses a wrong token even from the same player, and somebody with another seat', async () => {
    const t = await table({ ids: IDS });
    await t.tick(400);
    const host = await reopen(t);
    const sessionId = t.clients[0]?.rejoinRecord?.sessionId ?? '';
    const playerId = IDS[1] ?? '';
    for (const as of [
      { rejoin: { sessionId, seatToken: 'WRONG'.padEnd(22, 'x') }, playerId },
      { playerId: IDS[0] ?? '' },
    ]) {
      const back = await comeBack(t, host, 's1', as);
      expect(back.closeReason.get()).toEqual({ kind: 'rejected', code: 'BAD_TOKEN' });
      expect(host.status.get()).toBe('paused');
    }
    // Nobody is trapped: the next code works.
    expect((await comeBack(t, host, 's1', { playerId })).status.get()).toBe('playing');
  });

  it('lets whoever the host has scanned take the seat of a guest', async () => {
    const t = await table();
    await t.tick(400);
    const back = await comeBack(t, await reopen(t), 's1');
    expect(back.status.get()).toBe('playing');
    expect(back.game.get()?.forSeat).toBe('s1');
  });

  it('goes on with the time that was left, and adds up only the time played', async () => {
    const t = await table();
    await t.tick(20_000);
    await t.host.saveNow();
    const total = t.host.clock.get()?.totalMs ?? 0;
    const left = (t.host.clock.get()?.endsAt ?? 0) - t.clock.now;
    expect(left).toBeLessThan(total);
    void t.host.leave();
    await t.tick(10 * 60_000);

    const host = await reopen(t);
    await t.tick(5 * 60_000);
    expect(host.clock.get()).toBeNull();
    await comeBack(t, host, 's1');
    expect((host.clock.get()?.endsAt ?? 0) - t.clock.now).toBe(left);
    await t.tick(1_000);

    stageWin(host);
    expect(await host.act({ type: 'BUY_DEV_CARD' })).toMatchObject({ ok: true });
    expect(host.summary.get()?.durationMs).toBe(21_000);
  });

  it('forgets the save when somebody has won, also when the win comes right after a change', async () => {
    const t = await table();
    await t.tick(400);
    const id = await gameIdOf(t.storage);
    const host = await reopen(t);
    await comeBack(t, host, 's1');
    stageWin(host);
    void host.saveNow();
    expect(await host.act({ type: 'BUY_DEV_CARD' })).toMatchObject({ ok: true });
    await host.leave();
    await t.tick(3_000);
    expect(await t.storage.saves.all()).toEqual([]);
    expect(host.summary.get()?.record.gameId).toBe(id);
  });

  it('counts for both players in the end, and still brings their earlier games together', async () => {
    const [ann, bo] = [IDS[0] ?? '', IDS[1] ?? ''];
    const t = await table({ ids: [ann, bo] });
    await t.tick(400);
    const earlier = gameRecord(1, [ann, bo], 1);
    const got: GameRecord[] = [];
    const history = (games: GameRecord[], add: (r: GameRecord[]) => void) => ({
      list: () => Promise.resolve(games),
      add: (r: GameRecord[]) => {
        add(r);
        return Promise.resolve();
      },
    });
    const host = await reopen({
      ...t,
      deps: { ...t.deps, history: history([earlier], () => undefined) },
    });
    const guest = await comeBack(
      { ...t, deps: { ...t.deps, history: history([], (r) => got.push(...r)) } },
      host,
      's1',
      { playerId: bo },
    );
    for (let i = 0; i < 5; i += 1) await t.tick(300);
    expect(got).toEqual([earlier]);

    stageWin(host);
    expect(await host.act({ type: 'BUY_DEV_CARD' })).toMatchObject({ ok: true });
    await t.tick(300);
    const record = host.summary.get()?.record;
    expect(record?.players.map((p) => p.playerId)).toEqual([ann, bo]);
    expect(record?.winner).toBe('s0');
    expect(guest.summary.get()?.record).toEqual(record);
  });

  it('is written when the host closes the game, and plays on without any storage', async () => {
    const t = await table();
    await setupMove(t.host);
    await t.host.leave();
    expect(await listSavedGames(t.storage.saves)).toMatchObject([
      { problem: null, turn: 0, players: [{ name: 'Host', points: 1 }, { name: 'Bo' }] },
    ]);
    const without = await createLocalTable({
      players: ['Bo'],
      config: { ...presetConfig('standard', 2), seatOrderMode: 'lobby' },
      makeDeps: makeDepsFactory(new SessionClock()),
    });
    await without.clients[0]?.setReady(true);
    without.network.flush();
    await without.host.setReady(true);
    await without.host.start();
    expect(await setupMove(without.host)).toMatchObject({ ok: true });
    await without.host.leave();
  });
});

/** One card away from the win: the top card of the deck is a point. */
function stageWin(host: HostSession): void {
  let s = edit(inner(host).engine, (d) => {
    d.config.victoryTarget = 9;
    d.turn.phase = 'MAIN';
    d.turn.setupStep = null;
    d.turn.diceRolled = true;
    d.turn.activeSeat = 's0';
    d.devDeck.splice(d.devDeck.lastIndexOf('victory_point'), 1);
    d.devDeck.push('victory_point');
  });
  for (const v of spread(4, new Set(Object.keys(s.pieces.buildings))))
    s = placeBuilding(s, 's0', v, 'city');
  inner(host).engine = giveHand(s, 's0', { ore: 1, wool: 1, grain: 1 });
}
