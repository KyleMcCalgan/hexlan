import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { applyAction } from './apply';
import { getLegalActions } from './legal';
import { presetConfig } from './config';
import { createGame } from './create';
import { hashValue } from './hash';
import { checkInvariants } from './invariants';
import { projectEventFor, projectFor } from './project';
import { replay, type LoggedAction } from './replay';
import { Rng, seedToState } from './rng';
import { actionSchema, eventSchema, gameViewSchema, type GameEvent } from './schemas';
import type { GameState } from './types';
import { boost, randomMove } from './testing/bot';
import { players } from './testing/kit';

interface Played {
  state: GameState;
  log: LoggedAction[];
  events: GameEvent[];
  rejected: number;
  accepted: number;
}

function play(seed: string, n: number, steps: number, onStep?: (s: GameState) => void): Played {
  // Games for two run with the most generous harbours: one card for one.
  const preset = n === 2 ? 'busyPorts' : 'standard';
  const config = { ...presetConfig(preset, n as 2 | 3 | 4), victoryTarget: 8 };
  let state = createGame({ ...config, seatOrderMode: 'random' }, seed, players(n));
  const rng = new Rng(seedToState(`bot-${seed}`));
  const log: LoggedAction[] = [];
  const events: GameEvent[] = [];
  let rejected = 0;
  let accepted = 0;
  let lastTurn = -1;
  for (let i = 0; i < steps && state.turn.phase !== 'GAME_OVER'; i += 1) {
    if (state.turn.turnNumber !== lastTurn && state.turn.phase === 'PRE_ROLL') {
      lastTurn = state.turn.turnNumber;
      // The boost is a test edit between actions, so the log must carry it: replay uses `edits`.
      state = boost(state, rng);
    }
    const move = randomMove(state, rng);
    const before = hashValue(state);
    const r = applyAction(state, move.action, move.seat);
    if (r.ok) {
      accepted += 1;
      log.push({ actor: move.seat, action: move.action });
      events.push(...r.events);
      state = r.state;
    } else {
      rejected += 1;
      // I-12: a rejected action changes nothing.
      expect(hashValue(state)).toBe(before);
    }
    onStep?.(state);
  }
  return { state, log, events, rejected, accepted };
}

describe('engine properties (game-engine-testing.md)', () => {
  it('I-1 to I-9 hold after every action of random games, and rejections change nothing', () => {
    for (const [seed, n] of [
      ['prop-a-0001', 2],
      ['prop-b-0002', 3],
      ['prop-c-0003', 4],
    ] as const) {
      const out = play(seed, n, 700, (s) => {
        expect(checkInvariants(s)).toEqual([]);
      });
      expect(out.accepted).toBeGreaterThan(40);
      expect(out.rejected).toBeGreaterThan(0);
    }
  }, 90_000);

  it('plays some games to a winner, with the winning events in order', () => {
    let wins = 0;
    for (let i = 0; i < 4; i += 1) {
      const out = play(`win-seed-${i}000`, 3, 2500);
      if (out.state.winner !== null) {
        wins += 1;
        expect(out.state.turn.phase).toBe('GAME_OVER');
        expect(out.events.at(-1)?.type).toBe('GAME_WON');
        expect(out.events.filter((e) => e.type === 'GAME_WON')).toHaveLength(1);
      }
    }
    expect(wins).toBeGreaterThan(0);
  }, 90_000);

  it('events carry increasing versions equal to the state version they produced', () => {
    const out = play('versions-1', 3, 400);
    let last = 0;
    for (const e of out.events) {
      expect(e.version).toBeGreaterThanOrEqual(last);
      last = e.version;
    }
    expect(last).toBe(out.state.stateVersion);
  });

  it('is deterministic: the same seed and the same moves give the same state', () => {
    const a = play('determinism-1', 4, 600);
    const b = play('determinism-1', 4, 600);
    expect(hashValue(a.state)).toBe(hashValue(b.state));
    expect(a.events).toEqual(b.events);
  });

  it('every emitted event, projected view and legal-actions query matches its schema', () => {
    const out = play('schema-1', 3, 500, (s) => {
      expect(gameViewSchema.safeParse(projectFor(s, s.turn.activeSeat)).success).toBe(true);
    });
    for (const e of out.events) expect(eventSchema.safeParse(e).success).toBe(true);
    for (const l of out.log) expect(actionSchema.safeParse(l.action).success).toBe(true);
    const legal = getLegalActions(out.state, out.state.turn.activeSeat);
    for (const a of legal.actions) expect(typeof a).toBe('string');
  });

  it("I-11 a seat's view and events never reveal another seat's private data", () => {
    const out = play('secrecy-1', 4, 600, (s) => {
      const pub = JSON.stringify(projectFor(s, 'public'));
      expect(pub).not.toContain('"hand"');
      expect(pub).not.toContain('"devCards"');
      expect(pub).not.toContain('"devDeck"');
      expect(pub).not.toContain('"rng"');
      for (const id of s.seatOrder) {
        const view = projectFor(s, id);
        const text = JSON.stringify(view);
        expect(text.match(/"hand"/g)?.length ?? 0).toBeLessThanOrEqual(1);
        expect(text).not.toContain('"rng"');
        expect(text).not.toContain('"devDeck"');
        expect(Object.keys(view.me ?? {}).sort()).toEqual(['devCards', 'hand', 'totalVp']);
        for (const other of s.seatOrder) {
          if (other === id) continue;
          // The other seat's public entry holds counts only.
          expect(Object.keys(view.seats[other] ?? {}).sort()).toEqual(
            [
              'colour',
              'devCardCount',
              'handCount',
              'id',
              'longestRoadLength',
              'name',
              'playedDevCards',
              'playedKnights',
              'publicVp',
              'remaining',
            ].sort(),
          );
        }
      }
    });
    for (const e of out.events) {
      for (const id of out.state.seatOrder) {
        const seen = projectEventFor(e, id);
        if (e.type === 'STOLEN' && id !== e.from && id !== e.to)
          expect(seen).not.toHaveProperty('card');
        if (e.type === 'DISCARDED' && id !== e.seat) expect(seen).not.toHaveProperty('cards');
        if (e.type === 'DEV_CARD_BOUGHT' && id !== e.seat) expect(seen).not.toHaveProperty('card');
      }
      const publicSeen = projectEventFor(e, 'public');
      if (e.type === 'STOLEN') expect(publicSeen).not.toHaveProperty('card');
    }
  });

  it("after the game the winner's hidden points are revealed to everyone", () => {
    for (let i = 0; i < 4; i += 1) {
      const out = play(`reveal-${i}0000`, 3, 2500);
      if (out.state.winner !== null) {
        const view = projectFor(out.state, 'public');
        expect(view.revealed).toBeDefined();
        expect(view.winner).toBe(out.state.winner);
        return;
      }
    }
  }, 90_000);

  it('survives arbitrary syntactically valid actions from any seat at any moment', async () => {
    const t = (await import('./board/topology')).topology();
    const resource = fc.constantFrom('brick', 'lumber', 'wool', 'grain', 'ore' as const);
    const seat = fc.constantFrom('s0', 's1', 's2', 's3' as const);
    const bundle = fc.dictionary(resource, fc.integer({ min: 0, max: 5 }));
    const action = fc.oneof(
      fc.record({
        type: fc.constant('SETUP_PLACE_SETTLEMENT'),
        vertex: fc.constantFrom(...t.vertices),
      }),
      fc.record({ type: fc.constant('SETUP_PLACE_ROAD'), edge: fc.constantFrom(...t.edges) }),
      fc.record({ type: fc.constant('ROLL_DICE') }),
      fc.record({ type: fc.constant('DISCARD'), cards: bundle }),
      fc.record({ type: fc.constant('MOVE_ROBBER'), hex: fc.constantFrom(...t.hexes) }),
      fc.record({ type: fc.constant('STEAL_FROM'), seat }),
      fc.record({ type: fc.constant('BUILD_ROAD'), edge: fc.constantFrom(...t.edges) }),
      fc.record({ type: fc.constant('BUILD_SETTLEMENT'), vertex: fc.constantFrom(...t.vertices) }),
      fc.record({ type: fc.constant('BUILD_CITY'), vertex: fc.constantFrom(...t.vertices) }),
      fc.record({ type: fc.constant('BUY_DEV_CARD') }),
      fc.record({ type: fc.constant('PLAY_KNIGHT') }),
      fc.record({ type: fc.constant('PLAY_ROAD_BUILDING') }),
      fc.record({ type: fc.constant('PLAY_MONOPOLY'), resource }),
      fc.record({
        type: fc.constant('BANK_TRADE'),
        give: resource,
        giveCount: fc.integer({ min: 1, max: 4 }),
        take: resource,
      }),
      fc.record({
        type: fc.constant('PROPOSE_TRADE'),
        give: bundle,
        want: bundle,
        to: fc.array(seat, { minLength: 1, maxLength: 3 }),
      }),
      fc.record({
        type: fc.constant('RESPOND_TRADE'),
        tradeId: fc.constantFrom('t1', 't2'),
        accept: fc.boolean(),
      }),
      fc.record({ type: fc.constant('END_TURN') }),
      fc.anything(),
    );
    const states: GameState[] = [];
    play('fuzz-states', 3, 300, (s) => {
      if (states.length < 40 && s.stateVersion % 7 === 0) states.push(s);
    });
    await fc.assert(
      fc.property(fc.constantFrom(...states), seat, action, (state, who, act) => {
        const before = hashValue(state);
        const r = applyAction(state, act, who);
        expect(hashValue(state)).toBe(before);
        if (r.ok) expect(checkInvariants(r.state)).toEqual([]);
      }),
      { numRuns: 1500 },
    );
  }, 60_000);

  it('I-10 replaying the seed and the action log reproduces the final state', () => {
    // The test boost edits state between actions, so replay is checked on a boost-free game.
    const config = {
      ...presetConfig('standard', 3),
      victoryTarget: 8,
      seatOrderMode: 'random' as const,
    };
    let state = createGame(config, 'replay-seed-1', players(3));
    const rng = new Rng(seedToState('replay-bot'));
    const log: LoggedAction[] = [];
    for (let i = 0; i < 700 && state.turn.phase !== 'GAME_OVER'; i += 1) {
      const m = randomMove(state, rng);
      const r = applyAction(state, m.action, m.seat);
      if (r.ok) {
        state = r.state;
        log.push({ actor: m.seat, action: m.action });
      }
    }
    expect(log.length).toBeGreaterThan(60);
    const again = replay(config, 'replay-seed-1', players(3), log);
    expect(again.ok).toBe(true);
    if (again.ok) expect(hashValue(again.state)).toBe(hashValue(state));
    const bad = replay(config, 'replay-seed-1', players(3), [
      { actor: 's2', action: { type: 'END_TURN' } },
    ]);
    expect(bad).toMatchObject({ ok: false, index: 0 });
  });
});
