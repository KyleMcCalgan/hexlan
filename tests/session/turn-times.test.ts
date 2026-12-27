import { describe, expect, it } from 'vitest';
import { presetConfig, type GameState, type SeatId } from '../../src/engine';
import { Rng, seedToState } from '../../src/engine/rng';
import { boost, randomMove } from '../../src/engine/testing/bot';
import { memoryStorage } from '../../src/persistence';
import {
  HostSession,
  createLocalTable,
  type GameSession,
  type SeatTimes,
  type SessionDeps,
} from '../../src/session';
import { listSavedGames, loadSavedGame, packSave, unpackSave } from '../../src/session/saved-game';
import type { TimesLog } from '../../src/session/turn-times';
import { SessionClock, makeDepsFactory } from '../kit/session-kit';
import { parsers } from '../kit/storage-kit';

/** How long each player took (D-116), through the real sessions over the in-memory network. */
interface Inner {
  engine: GameState;
  times: TimesLog | null;
}
const inner = (host: HostSession) => host as unknown as Inner;
const timesOf = (host: HostSession): TimesLog => {
  const { times } = inner(host);
  if (times === null) throw new Error('no times');
  return times;
};
const total = (s: SeatTimes | undefined): number =>
  s === undefined ? 0 : s.openingMs + s.rollMs + s.playMs;

async function started() {
  const storage = memoryStorage(parsers);
  const clock = new SessionClock();
  let deps: SessionDeps | undefined;
  const t = await createLocalTable({
    players: ['Bo', 'Cy'],
    config: {
      ...presetConfig('standard', 3),
      seatOrderMode: 'lobby',
      victoryTarget: 4,
      turnTimer: false,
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
  const tick = (ms: number) => {
    for (let at = 0; at < ms; at += 100)
      clock.advance(100, () => {
        t.network.flush();
      });
    t.network.flush();
  };
  const by = (seat: SeatId): GameSession => {
    const who = seat === 's0' ? t.host : t.clients.find((c) => c.mySeat.get() === seat);
    if (who === undefined) throw new Error(seat);
    return who;
  };
  /** One random move by whoever may move. */
  const rng = new Rng(seedToState('times'));
  const move = async (rich = false) => {
    const host = inner(t.host);
    if (rich && host.engine.turn.phase === 'PRE_ROLL') host.engine = boost(host.engine, rng);
    const { seat, action } = randomMove(host.engine, rng);
    const answer = by(seat).act(action);
    tick(100);
    await answer;
  };
  return { ...t, deps, storage, tick, by, move };
}
type Started = Awaited<ReturnType<typeof started>>;

async function open(t: Started): Promise<void> {
  while (inner(t.host).engine.turn.phase === 'SETUP') await t.move();
}

async function saved(t: Started) {
  const [info] = await listSavedGames(t.storage.saves);
  if (info === undefined) throw new Error('nothing saved');
  const save = await loadSavedGame(t.storage.saves, info.gameId);
  if (!save.ok) throw new Error('not readable');
  return save;
}

describe('how long each player takes', () => {
  it('tells waiting for the roll from the rest of the turn, and keeps the opening apart', async () => {
    const t = await started();
    await open(t);
    const seat = inner(t.host).engine.turn.activeSeat;
    const start = timesOf(t.host).seats[seat];
    expect(start?.openingMs).toBeGreaterThan(0);
    expect(start).toMatchObject({ rollMs: 0, playMs: 0, turns: 0, longest: null });

    t.tick(12_000);
    void t.by(seat).act({ type: 'ROLL_DICE' });
    t.tick(100);
    const rolled = timesOf(t.host).seats[seat];
    expect(rolled?.rollMs).toBeGreaterThanOrEqual(12_000);
    expect(rolled?.rollMs).toBeLessThan(12_500);
    // After a 7 the robber comes first.
    while (inner(t.host).engine.turn.phase !== 'MAIN') await t.move();
    t.tick(30_000);
    void t.by(seat).act({ type: 'END_TURN' });
    t.tick(100);
    const done = timesOf(t.host).seats[seat];
    expect(done?.playMs).toBeGreaterThanOrEqual(30_000);
    expect(done?.playMs).toBeLessThan(33_000);
    expect(done).toMatchObject({
      turns: 1,
      longest: { ms: (done?.rollMs ?? 0) + (done?.playMs ?? 0), turn: 1 },
    });
  });

  it('leaves out a pause, and goes on after a resume', async () => {
    const t = await started();
    await open(t);
    const seat = inner(t.host).engine.turn.activeSeat;
    const other = t.clients.find((c) => c.mySeat.get() !== seat);
    t.tick(5_000);
    await other?.leave();
    t.tick(100);
    expect(t.host.status.get()).toBe('paused');
    t.tick(600_000);
    await t.host.leave();
    const save = await saved(t);
    expect(save.game.times).toEqual(timesOf(t.host));
    expect(save.game.playedMs).toBeLessThan(60_000);
    expect(timesOf(HostSession.resume(t.deps, save))).toEqual(save.game.times);
  });

  it('adds up to the length of the game, and everybody hears the same', async () => {
    const t = await started();
    let waited = 0;
    for (let i = 0; i < 8_000 && t.host.status.get() !== 'ended'; i += 1) {
      const { turn } = inner(t.host).engine;
      const at = timesOf(t.host).at;
      const waiting = turn.phase === 'DISCARD' && (turn.discardsOwed[turn.activeSeat] ?? 0) === 0;
      await t.move(true);
      if (waiting) waited += timesOf(t.host).at - at;
    }
    const summary = t.host.summary.get();
    const times = summary?.times ?? {};
    const all = Object.values(times);
    expect(all).toHaveLength(3);
    expect(all.reduce((n, s) => n + total(s), 0) + waited).toBe(summary?.durationMs);
    expect(all.reduce((n, s) => n + s.turns, 0)).toBe(summary?.stats.turns);
    for (const s of all) {
      expect(s.longest === null).toBe(s.turns === 0);
      expect(s.longest?.ms ?? 0).toBeLessThanOrEqual(s.rollMs + s.playMs);
      expect((s.longest?.ms ?? 0) * s.turns).toBeGreaterThanOrEqual(s.rollMs + s.playMs);
    }
    for (const c of t.clients) expect(c.summary.get()?.times).toEqual(times);
  });

  it('opens a game from before, which then says nothing about time', async () => {
    const t = await started();
    t.tick(5_000);
    await t.host.saveNow();
    const { game } = await saved(t);
    const old = { ...game, formatVersion: 3 as const };
    delete old.times;
    const read = unpackSave(packSave(old, 'A', 1));
    if (!read.ok) throw new Error(read.reason);
    expect(inner(HostSession.resume(t.deps, { game: read.game, slot: 'A' })).times).toBeNull();
    // One that is broken costs the times, not the game.
    const broken = { ...game, times: { at: -1 } } as unknown as typeof game;
    const still = unpackSave(packSave(broken, 'A', 1));
    expect(still.ok && still.game.times === undefined).toBe(true);
  });
});
