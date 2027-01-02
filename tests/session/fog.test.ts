import { describe, expect, it } from 'vitest';
import {
  CONFIG_RANGES,
  applyConfigPatch,
  presetConfig,
  seasConfig,
  topologyOf,
  type Action,
  type GameConfig,
} from '../../src/engine';
import { type MessageBody } from '../../src/protocol';
import { createLocalTable, type ClientSession, type GameSession } from '../../src/session';
import { SessionClock, makeDepsFactory } from '../kit/session-kit';

/** Fog (D-129) and the robber in somebody's hand (D-130), through the real sessions over the in-memory network. */
async function table(fog: boolean, rules = presetConfig('standard', 3)) {
  const base: GameConfig = {
    ...rules,
    seatOrderMode: 'lobby',
    turnTimer: false,
  };
  const made = applyConfigPatch(
    base,
    rules.seas === undefined ? { board: { fog: { tiles: fog, numbers: fog } } } : {},
  );
  if (!made.ok) throw new Error('refused');
  const clock = new SessionClock();
  const t = await createLocalTable({
    players: ['Bo', 'Cy'],
    config: made.config,
    makeDeps: makeDepsFactory(clock),
  });
  const [bo, cy] = t.clients;
  if (bo === undefined || cy === undefined) throw new Error('no clients');
  const flush = () => {
    t.network.flush();
  };
  for (const c of t.clients) await c.setReady(true);
  flush();
  await t.host.setReady(true);
  expect(await t.host.start()).toEqual({ ok: true });
  clock.advance(500, flush);
  const sessions: GameSession[] = [t.host, bo, cy];
  const now = () => t.host.game.get();
  const act = async (action: Action) => {
    const seat = now()?.turn.activeSeat;
    const who = sessions.find((s) => s.mySeat.get() === seat);
    const done = who?.act(action);
    flush();
    expect(await done).toMatchObject({ ok: true });
    flush();
  };
  const active = () => sessions.find((s) => s.mySeat.get() === now()?.turn.activeSeat);
  /** Plays on until somebody has to move the robber. */
  const toRobber = async () => {
    for (let i = 0; i < 400; i += 1) {
      const view = active()?.game.get();
      const hints = active()?.hints.get();
      if (view == null || hints == null) throw new Error('no game');
      const { phase, setupStep } = view.turn;
      if (phase === 'ROBBER_MOVE') return;
      if (phase === 'SETUP') {
        const at = hints.settlementVertices;
        await act(
          setupStep?.expecting === 'settlement'
            ? { type: 'SETUP_PLACE_SETTLEMENT', vertex: at[(i * 7) % at.length] ?? '' }
            : { type: 'SETUP_PLACE_ROAD', edge: hints.roadEdges[0] ?? '' },
        );
      } else if (phase === 'PRE_ROLL') await act({ type: 'ROLL_DICE' });
      else if (phase === 'MAIN') await act({ type: 'END_TURN' });
      else throw new Error(phase);
    }
  };
  return { host: t.host, bo, cy, flush, act, toRobber, sessions };
}

describe('a game in fog', () => {
  it('shows every phone the same land as it is found, and never the seed', async () => {
    const { host, bo, cy, toRobber, sessions } = await table(true);
    const hidden = () =>
      Object.values(host.game.get()?.board.hexes ?? {}).filter((h) => h.terrain === 'unknown')
        .length;
    expect(hidden()).toBe(18);
    expect(host.startPlan.get()?.seed).not.toBe('');
    for (const s of [bo, cy]) expect(s.startPlan.get()?.seed).toBe('');
    await toRobber();
    expect(hidden()).toBeLessThan(18);
    for (const s of sessions) {
      const view = s.game.get();
      expect(view?.seed).toBe('');
      expect(view?.board).toEqual(host.game.get()?.board);
      const found = s.events.get().flatMap((e) => (e.type === 'TILES_FOUND' ? e.tiles : []));
      expect(found).toHaveLength(18 - hidden());
      for (const { hex, terrain, token } of found)
        expect(view?.board.hexes[hex]).toEqual({ terrain, token });
      for (const v of Object.keys(view?.pieces.buildings ?? {}))
        for (const h of topologyOf(view?.board ?? { hexes: {} }).vertexHexes[v] ?? [])
          expect(view?.board.hexes[h]?.terrain).not.toBe('unknown');
    }
  });

  it('tells the seed when there is no fog', async () => {
    const { host, bo } = await table(false);
    expect(bo.startPlan.get()).toEqual(host.startPlan.get());
  });
});

const force = (client: ClientSession, hex: string | null) =>
  (client as unknown as { sendBody(b: MessageBody): boolean }).sendBody({
    t: 'ROBBER_HOVER',
    d: { hex },
  });

describe('the robber before it is put down', () => {
  it('is seen by everybody else where it is tried, until it is down', async () => {
    const { toRobber, sessions, flush, act } = await table(false);
    await toRobber();
    const mover = sessions.find((s) => s.game.get()?.turn.activeSeat === s.mySeat.get());
    const others = sessions.filter((s) => s !== mover);
    const [one = '', two = ''] = mover?.hints.get()?.robberHexes ?? [];
    const seat = mover?.mySeat.get();
    for (const hex of [one, two]) {
      mover?.hoverRobber(hex);
      flush();
      for (const s of others) expect(s.robberHover.get()).toEqual({ seat, hex });
      expect(mover?.robberHover.get()).toBeNull();
    }
    mover?.hoverRobber(null);
    flush();
    for (const s of others) expect(s.robberHover.get()).toBeNull();
    mover?.hoverRobber(two);
    flush();
    await act({ type: 'MOVE_ROBBER', hex: two });
    for (const s of others) expect(s.robberHover.get()).toBeNull();
    // Nobody holds it now.
    mover?.hoverRobber(one);
    flush();
    for (const s of others) expect(s.robberHover.get()).toBeNull();
  });

  it('shows the pirate in the same way, on the sea and where it may go', async () => {
    const { toRobber, sessions, flush, act } = await table(false, {
      ...seasConfig('shores', 3),
      // Nobody has to give cards back first.
      discardLimit: CONFIG_RANGES.discardLimit.max,
    });
    await toRobber();
    const mover = sessions.find((s) => s.game.get()?.turn.activeSeat === s.mySeat.get());
    const others = sessions.filter((s) => s !== mover);
    const seat = mover?.mySeat.get();
    const hex = mover?.hints.get()?.pirateHexes.find((h) => h !== null) ?? '';
    mover?.hoverRobber(hex);
    flush();
    for (const s of others) expect(s.robberHover.get()).toEqual({ seat, hex });
    // It is on this tile already, so it may not go there.
    mover?.hoverRobber(null);
    mover?.hoverRobber(mover.game.get()?.pirateHex ?? '');
    flush();
    for (const s of others) expect(s.robberHover.get()).toBeNull();
    mover?.hoverRobber(hex);
    flush();
    await act({ type: 'MOVE_PIRATE', hex });
    for (const s of others) expect(s.robberHover.get()).toBeNull();
  });

  it('is not moved by anybody else, nor to where it may not go', async () => {
    const { toRobber, sessions, flush, bo, cy, host } = await table(false);
    await toRobber();
    const view = host.game.get();
    const active = view?.turn.activeSeat;
    const legal = sessions.find((s) => s.mySeat.get() === active)?.hints.get()?.robberHexes ?? [];
    for (const c of [bo, cy]) {
      const mine = c.mySeat.get() === active;
      force(c, mine ? (view?.robberHex ?? null) : (legal[0] ?? null));
      force(c, 'h40,40');
      flush();
      for (const s of sessions) expect(s.robberHover.get()).toBeNull();
    }
  });
});
