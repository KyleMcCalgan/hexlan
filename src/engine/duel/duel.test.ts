import { describe, expect, it } from 'vitest';
import { seasConfig } from '../config';
import { createGame } from '../create';
import { hintsFromView } from '../hints';
import { checkInvariants } from '../invariants';
import { projectFor } from '../project';
import {
  edit,
  giveHand,
  mainPhase,
  must,
  players,
  rejected,
  rollingTo,
  runSetup,
} from '../testing/kit';
import type { GameState } from '../types';
import { neutralsOf } from './seats';

const start = () =>
  createGame({ ...seasConfig('shores', 2), seatOrderMode: 'lobby' }, 'duel-seed', players(2));
const ready = (): GameState => {
  const s = runSetup(start());
  return giveHand(giveHand(s, 's0', {}), 's1', {});
};
/** Any number but a seven that gives nobody gold, so the first roll leads straight to the second. */
const quietRoll = (s: GameState): GameState => {
  for (const total of [3, 4, 5, 9, 10, 11]) {
    const r = must(rollingTo(s, total), { type: 'ROLL_DICE' });
    if (r.state.turn.phase === 'PRE_ROLL') return r.state;
  }
  throw new Error('no quiet roll');
};

describe('the published rules for two', () => {
  it('begin with two neutral settlements and five tokens each', () => {
    const s = start();
    expect(neutralsOf(s)).toEqual(['s2', 's3']);
    expect(Object.values(s.pieces.buildings).map((b) => b.seat)).toEqual(['s2', 's3']);
    expect(s.seatOrder.map((id) => s.seats[id]?.tokens)).toEqual([5, 5]);
    expect(checkInvariants(s)).toEqual([]);
  });

  it('have two rolls in a turn that never show the same number', () => {
    for (let i = 0; i < 40; i += 1) {
      const s = edit(ready(), (d) => {
        d.rng.s[0] = i * 7919;
      });
      const one = must(s, { type: 'ROLL_DICE' }).state;
      if (one.turn.phase !== 'PRE_ROLL') continue;
      expect(rejected(one, { type: 'END_TURN' })).toBe('MUST_ROLL_FIRST');
      const two = must(one, { type: 'ROLL_DICE' });
      const total = (roll: readonly number[] | null | undefined) =>
        (roll ?? []).reduce((a, b) => a + b, 0);
      expect(total(two.state.turn.lastRoll)).not.toBe(total(one.turn.lastRoll));
    }
  });

  it('let the second roll follow a seven and its robber', () => {
    const seven = must(rollingTo(ready(), 7), { type: 'ROLL_DICE' }).state;
    expect(seven.turn.phase).toBe('ROBBER_MOVE');
    const moved = must(seven, { type: 'MOVE_PIRATE', hex: null }).state;
    expect(moved.turn.phase).toBe('PRE_ROLL');
  });

  it('ask for a neutral road after a road, and for none after a ship', () => {
    const s = mainPhase(giveHand(ready(), 's0', { brick: 1, lumber: 2, wool: 1 }));
    const hints = hintsFromView(projectFor(s, 's0'));
    const road = must(s, { type: 'BUILD_ROAD', edge: hints.roadEdges[0] ?? '' }).state;
    expect(road.turn.phase).toBe('DECIDE');
    const places = hintsFromView(projectFor(road, 's0')).neutralPlaces;
    expect(new Set(places.map((p) => p.owner))).toEqual(new Set(['s2', 's3']));
    const [place] = places;
    if (place === undefined) throw new Error('no place');
    const done = must(road, { type: 'PLACE_NEUTRAL', ...place }).state;
    expect(done.turn.phase).toBe('MAIN');
    expect(done.pieces.roads[place.at]).toBe(place.owner);
    const ship = hintsFromView(projectFor(s, 's0')).shipEdges[0];
    if (ship !== undefined)
      expect(must(s, { type: 'BUILD_SHIP', edge: ship }).state.turn.phase).toBe('MAIN');
  });

  it('give two cards by chance for two of the own choice, once in a turn', () => {
    const s = giveHand(giveHand(quietRoll(ready()), 's0', { ore: 1 }), 's1', { wool: 1 });
    const taken = must(s, { type: 'TOKEN_TRADE' }).state;
    expect(taken.seats.s0?.hand).toMatchObject({ ore: 1, wool: 1 });
    expect(rejected(taken, { type: 'GIVE_BACK', cards: { ore: 1 } })).toBe('WRONG_COUNT');
    const given = must(taken, { type: 'GIVE_BACK', cards: { ore: 1, wool: 1 } }).state;
    expect(given.seats.s1?.hand).toMatchObject({ ore: 1, wool: 1 });
    expect(given.turn.phase).toBe('PRE_ROLL');
    expect(rejected(given, { type: 'TOKEN_TRADE' })).toBe('ONCE_PER_TURN');
  });

  it('cost the leader two tokens and anybody else one', () => {
    const s = giveHand(ready(), 's1', { wool: 2 });
    const before = s.seats.s0?.tokens ?? 0;
    expect(must(s, { type: 'TOKEN_TRADE' }).state.seats.s0?.tokens).toBe(before - 1);
    const ahead = edit(s, (d) => {
      if (d.seats.s0) d.seats.s0.bonusVp = { islands: 2 };
    });
    expect(must(ahead, { type: 'TOKEN_TRADE' }).state.seats.s0?.tokens).toBe(before - 2);
  });

  it('send the robber off a board without a desert, from where a Knight brings it back', () => {
    const away = must(ready(), { type: 'TOKEN_ROBBER', hex: null }).state;
    expect(away.robberHex).toBeNull();
    expect(checkInvariants(away)).toEqual([]);
    const back = edit(away, (d) => {
      d.turn.phase = 'ROBBER_MOVE';
      d.turn.resumePhase = 'MAIN';
    });
    const hex = hintsFromView(projectFor(back, 's0')).robberHexes[0] ?? '';
    expect(must(back, { type: 'MOVE_ROBBER', hex }).state.robberHex).toBe(hex);
  });

  it('take the largest army away from who gives a Knight back below the other', () => {
    const s = edit(ready(), (d) => {
      for (const [id, n] of [
        ['s0', 3],
        ['s1', 3],
      ] as const) {
        const seat = d.seats[id];
        if (seat === undefined) continue;
        for (let i = 0; i < n; i += 1) {
          d.devDeck.splice(d.devDeck.indexOf('knight'), 1);
          d.devDiscard.push('knight');
          seat.devCards.push({ type: 'knight', boughtOnTurn: 0, played: true });
        }
        seat.playedKnights = n;
      }
      d.awards.largestArmy = { holder: 's0', size: 3 };
    });
    const tokens = s.seats.s0?.tokens ?? 0;
    const r = must(s, { type: 'RETIRE_KNIGHT' }).state;
    expect(r.seats.s0?.tokens).toBe(tokens + 2);
    expect(r.awards.largestArmy).toEqual({ holder: 's1', size: 3 });
    expect(rejected(r, { type: 'RETIRE_KNIGHT' })).toBe('ONCE_PER_TURN');
    expect(checkInvariants(r)).toEqual([]);
  });

  it('do not show a spectator which cards changed hands', () => {
    const s = giveHand(ready(), 's1', { wool: 2 });
    const r = must(s, { type: 'TOKEN_TRADE' });
    expect(r.events.find((e) => e.type === 'CARDS_MOVED')).toHaveProperty('cards');
    expect(JSON.stringify(projectFor(r.state, 'public'))).not.toContain('"hand"');
  });
});
