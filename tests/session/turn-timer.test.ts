import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  applyAction,
  checkInvariants,
  createGame,
  presetConfig,
  type GameConfig,
  type GameState,
} from '../../src/engine';
import { edit, giveHand } from '../../src/engine/testing/kit';
import { clockAfter, forcedAction } from '../../src/session/turn-clock';
import { newTable, type Table } from '../kit/session-kit';

/** The turn timer (D-077) through the real sessions over the in-memory network. */
async function started(patch: Partial<GameConfig> = {}): Promise<Table> {
  const t = await newTable({
    players: ['Bo', 'Cy'],
    config: { ...presetConfig('standard', 3), seatOrderMode: 'lobby', ...patch },
  });
  for (const c of t.clients) await c.setReady(true);
  t.network.flush();
  await t.host.setReady(true);
  expect(await t.host.start()).toEqual({ ok: true });
  t.network.flush();
  return t;
}
const inner = (t: Table) => t.host as unknown as { engine: GameState };
const turn = (t: Table) => inner(t).engine.turn;
const left = (t: Table) => (t.host.clock.get()?.endsAt ?? Number.NaN) - t.clock.now;
/** Nobody touches a phone until the opening is over: the timer plays it. */
const idleOpening = (t: Table) => {
  t.tick(6 * 60_000);
};
/** Rolls until a total that is not 7, by staging the state after a roll. */
const toMain = (t: Table) => {
  inner(t).engine = edit(inner(t).engine, (d) => {
    d.turn.phase = 'MAIN';
    d.turn.diceRolled = true;
    d.turn.lastRoll = [1, 1];
  });
};

describe('turn timer', () => {
  it('starts at 7 and 60 seconds, and every phone shows the same time', async () => {
    const config = presetConfig('standard', 3);
    expect(config).toMatchObject({ turnTimer: true, rollSeconds: 7, turnSeconds: 60 });
    const t = await started();
    expect(left(t)).toBe(60_000);
    for (const c of t.clients) expect(c.clock.get()).toEqual(t.host.clock.get());
  });

  it('places a settlement and its road for a player who does nothing in the opening', async () => {
    const t = await started();
    t.tick(59_900);
    expect(turn(t).activeSeat).toBe('s0');
    t.tick(200);
    expect(turn(t)).toMatchObject({ phase: 'SETUP', activeSeat: 's1' });
    const { pieces } = inner(t).engine;
    expect(Object.keys(pieces.buildings)).toHaveLength(1);
    expect(Object.keys(pieces.roads)).toHaveLength(1);
    expect(t.clients[0]?.game.get()?.pieces).toEqual(t.host.game.get()?.pieces);
  });

  it('rolls after 7 seconds, and ends the turn after 60 more', async () => {
    const t = await started();
    idleOpening(t);
    expect(turn(t)).toMatchObject({ phase: 'PRE_ROLL', turnNumber: 1 });
    t.tick(6_800);
    expect(turn(t).diceRolled).toBe(false);
    t.tick(200);
    expect(turn(t).diceRolled).toBe(true);
    t.tick(59_800);
    expect(turn(t).turnNumber).toBe(1);
    t.tick(200);
    expect(turn(t)).toMatchObject({ phase: 'PRE_ROLL', turnNumber: 2, activeSeat: 's1' });
    for (const c of t.clients) expect(c.game.get()?.turn).toEqual(t.host.game.get()?.turn);
  });

  it('gives 15 seconds back for a piece, never more than the full time', () => {
    const state = edit(createGame(presetConfig('standard', 3), 'timer-seed', seats), (d) => {
      d.turn.phase = 'MAIN';
      d.turn.turnNumber = 4;
    });
    const clock = clockAfter(null, state, [], 0);
    expect(clock?.endsAt).toBe(60_000);
    const built = [
      { type: 'BUILT', version: 1, seat: 's0', piece: 'road', at: 'x', vp: 2 },
    ] as const;
    expect(clockAfter(clock, state, built, 40_000)?.endsAt).toBe(75_000); // 20 left, so 35
    expect(clockAfter(clock, state, built, 5_000)?.endsAt).toBe(65_000); // 55 left, so 60
    expect(clockAfter(clock, state, [], 40_000)).toBe(clock); // a trade or a card gives nothing
  });

  it('gives two players 30 seconds, and a piece never brings it above that', () => {
    const state = edit(
      createGame(presetConfig('twoPlayer'), 'timer-seed', seats.slice(0, 2)),
      (d) => {
        d.turn.phase = 'MAIN';
        d.turn.turnNumber = 4;
      },
    );
    const clock = clockAfter(null, state, [], 0);
    expect(clock).toMatchObject({ totalMs: 30_000, endsAt: 30_000 });
    const built = [
      { type: 'BUILT', version: 1, seat: 's0', piece: 'road', at: 'x', vp: 2 },
    ] as const;
    expect(clockAfter(clock, state, built, 20_000)?.endsAt).toBe(45_000); // 10 left, so 25
    expect(clockAfter(clock, state, built, 10_000)?.endsAt).toBe(40_000); // 20 left, so 30
  });

  it('does not run at all when it is switched off', async () => {
    const t = await started({ turnTimer: false });
    expect(t.host.clock.get()).toBeNull();
    t.tick(10 * 60_000);
    expect(inner(t).engine.stateVersion).toBe(0);
  });

  it('finishes free roads before it ends the turn', async () => {
    const t = await started();
    idleOpening(t);
    toMain(t);
    inner(t).engine = edit(inner(t).engine, (d) => {
      d.turn.freeRoadsLeft = 2;
    });
    const roads = Object.keys(inner(t).engine.pieces.roads).length;
    t.tick(68_000);
    expect(turn(t).turnNumber).toBeGreaterThan(1);
    expect(Object.keys(inner(t).engine.pieces.roads)).toHaveLength(roads + 2);
  });

  it('stands still while a player is away, and goes on when they are back', async () => {
    const t = await started();
    t.tick(20_000);
    const gone = t.clients[1];
    const record = gone?.rejoinRecord;
    await gone?.leave();
    t.network.flush();
    expect(t.host.status.get()).toBe('paused');
    expect(t.host.clock.get()).toBeNull();
    expect(t.clients[0]?.clock.get()).toBeNull();
    t.tick(5 * 60_000);
    expect(inner(t).engine.stateVersion).toBe(0);

    const { ClientSession } = await import('../../src/session');
    const pairing = await t.host.reconnectSeat('s2');
    if (!pairing.ok || record === null || record === undefined) throw new Error('no pairing');
    const back = await ClientSession.join(t.deps, {
      offerText: pairing.handle.offerText,
      name: 'Cy',
      rejoin: { sessionId: record.sessionId, seatToken: record.seatToken },
    });
    if (!back.ok) throw new Error('no rejoin');
    await pairing.handle.submitAnswer(back.session.answerText);
    t.network.flush();
    expect(t.host.status.get()).toBe('playing');
    expect(left(t)).toBeGreaterThan(39_000);
    expect(left(t)).toBeLessThanOrEqual(40_000);
    for (const c of [t.clients[0], back.session])
      expect(c?.clock.get()).toEqual(t.host.clock.get());
  });
});

const seats = (['s0', 's1', 's2'] as const).map((id, i) => ({
  id,
  name: id,
  colour: (['c1', 'c2', 'c3'] as const)[i] ?? 'c1',
}));

describe('forcedAction', () => {
  it('discards what every player owes on a 7', () => {
    let s = createGame(presetConfig('standard', 3), 'discard-seed', seats);
    s = giveHand(s, 's0', { brick: 5, ore: 4 });
    s = giveHand(s, 's2', { wool: 8 });
    s = edit(s, (d) => {
      d.turn.phase = 'DISCARD';
      d.turn.resumePhase = 'MAIN';
      d.turn.discardsOwed = { s0: 4, s2: 4 };
    });
    const seen: (string | undefined)[] = [];
    for (let i = 0; i < 2; i += 1) {
      const step = forcedAction(s, () => 7);
      seen.push(step?.seat);
      const r = applyAction(s, step?.action, step?.seat ?? 's0');
      if (!r.ok) throw new Error(r.error);
      s = r.state;
    }
    expect(seen.sort()).toEqual(['s0', 's2']);
    expect(s.turn.phase).toBe('ROBBER_MOVE');
  });

  it('is always legal: a game in which nobody ever moves goes on and stays sound', async () => {
    await fc.assert(
      fc.property(fc.integer({ min: 1, max: 2 ** 31 }), (seed) => {
        let x = seed;
        const random = () => (x = (Math.imul(x, 48271) >>> 0) + 1);
        let s = createGame(presetConfig('standard', 3), `idle-${String(seed)}`, seats);
        for (let i = 0; i < 160 && s.winner === null; i += 1) {
          const step = forcedAction(s, random);
          if (step === null) throw new Error(`nothing to do in ${s.turn.phase}`);
          const r = applyAction(s, step.action, step.seat);
          if (!r.ok) throw new Error(`${step.action.type}: ${r.error}`);
          s = r.state;
          expect(checkInvariants(s)).toEqual([]);
        }
        expect(s.turn.turnNumber).toBeGreaterThan(20);
      }),
      { numRuns: 25 },
    );
  });
});
