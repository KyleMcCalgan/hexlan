// Gentle, not stupid: over played games it leaves the player alone where the sharp one does not, and it still wins.
import { describe, expect, it } from 'vitest';
import { createBot, type BotLevel } from '../../../src/bot';
import { reachOf } from '../../../src/bot/know/reach';
import {
  applyAction,
  legalRobberHexes,
  factsOfView,
  topology,
  type GameState,
  type HexId,
  type SeatId,
} from '../../../src/engine';
import { STANDARD } from '../../../tools/sim/rules';
import { isWrong, runShard, type RunOptions } from '../../../tools/sim/run';
import { seededRandom } from '../../../tools/sim/random';
import { seen } from '../know/kit';
import { playedMoments, type Moment } from '../positions';

// The difference in roads is small (0.08 places a road against 0.10 in 40 games), so 8 games are too few to see it.
const moments = playedMoments(
  Array.from({ length: 24 }, (_, i) => `gentle-${String(i).padStart(4, '0')}`),
);
const otherOf = (seat: SeatId): SeatId => (seat === 's0' ? 's1' : 's0');

function decide(level: BotLevel, state: GameState, seat: SeatId) {
  return createBot(level, seat, seededRandom('gentle')).decide(seen(state, seat));
}

/** The cards a tile costs a seat: ways to roll it, times its buildings there. */
function cost(state: GameState, hex: HexId, seat: SeatId): number {
  const token = state.board.hexes[hex]?.token;
  const ways = token === null || token === undefined ? 0 : 6 - Math.abs(7 - token);
  return (topology().hexVertices[hex] ?? []).reduce((n, v) => {
    const b = state.pieces.buildings[v];
    return b?.seat === seat ? n + ways * (b.kind === 'city' ? 2 : 1) : n;
  }, 0);
}

/** How often the robber goes to the tile that costs the other player most, where there is a choice. */
function robsBest(level: BotLevel, list: Moment[]): { best: number; of: number } {
  let best = 0;
  let of = 0;
  for (const { state, seat } of list) {
    const them = otherOf(seat);
    const costs = legalRobberHexes(factsOfView(seen(state, seat)), seat)
      .filter((h) => cost(state, h, seat) === 0)
      .map((h) => cost(state, h, them))
      .filter((n) => n > 0);
    if (new Set(costs).size < 2) continue;
    const action = decide(level, state, seat);
    if (action?.type !== 'MOVE_ROBBER') continue;
    of += 1;
    if (cost(state, action.hex, them) === Math.max(...costs)) best += 1;
  }
  return { best, of };
}

/** The places within two roads that the other player loses to what is done with one road's cards. */
function cutOff(level: BotLevel): { lost: number; roads: number } {
  let lost = 0;
  let roads = 0;
  for (const moment of moments) {
    const { seat } = moment;
    if (moment.state.turn.phase !== 'MAIN' || moment.state.turn.freeRoadsLeft > 0) continue;
    const state = structuredClone(moment.state);
    const me = state.seats[seat];
    if (me === undefined) continue;
    me.hand = { brick: 1, lumber: 1, wool: 0, grain: 0, ore: 0 };
    me.devCards = [];
    const action = decide(level, state, seat);
    if (action?.type !== 'BUILD_ROAD') continue;
    const applied = applyAction(state, action, seat);
    if (!applied.ok) throw new Error(applied.error);
    const them = otherOf(seat);
    const near = (s: GameState) =>
      [...reachOf(seen(s, seat), them)].filter(([, way]) => way.roads <= 2).length;
    roads += 1;
    lost += near(state) - near(applied.state);
  }
  return { lost, roads };
}

describe('relaxed: its character', () => {
  it('seldom puts the robber on the best tile of the player, where sharp mostly does', () => {
    const robbing = moments.filter((m) => m.state.turn.phase === 'ROBBER_MOVE');
    const relaxed = robsBest('relaxed', robbing);
    const sharp = robsBest('sharp', robbing);
    expect(relaxed.of).toBeGreaterThan(20);
    expect(relaxed.best / relaxed.of).toBeLessThan(0.1);
    expect(sharp.best / sharp.of).toBeGreaterThan(0.5);
  });

  it('cuts off fewer places of the player with its roads than sharp does', () => {
    const relaxed = cutOff('relaxed');
    const sharp = cutOff('sharp');
    expect(relaxed.roads).toBeGreaterThan(20);
    expect(sharp.roads).toBeGreaterThan(20);
    expect(relaxed.lost / relaxed.roads).toBeLessThan(sharp.lost / sharp.roads);
  });

  const options: RunOptions = {
    games: 40,
    a: 'relaxed',
    b: 'relaxed',
    seed: 11,
    rules: [STANDARD.name],
    turnLimit: 400,
    check: true,
  };

  it('finishes its games, also against itself', () => {
    const part = runShard(options, 0, 1);
    expect(part.games.filter(isWrong)).toEqual([]);
    expect(part.games.filter((g) => g.winner === null)).toEqual([]);
  });

  it('ends every turn at a harbour that takes one card for one', () => {
    const part = runShard({ ...options, seed: 1, rules: ['harbourRates'] }, 0, 1);
    expect(part.games.filter(isWrong)).toEqual([]);
  });
});
