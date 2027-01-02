// The sharp opponent: it compares what it could do by how soon that lets it win, and the others later.
import type { Action, SeatId } from '../../engine';
import { createMemory, type Memory } from '../memory';
import type { BotPlayer, BotView, Random } from '../types';
import { cardPlays, freeRoads, knightPlay } from './cards';
import { opening } from './opening';
import { buildOptions } from './options';
import { discard, moveRobber, steal } from './robber';
import { judgeOf, score, type Judge } from './score';
import { SHARP_WEIGHTS, type Weights } from './weights';
import { worldOf } from './world';

export function createSharpBot(
  seat: SeatId,
  random: Random,
  weights: Weights = SHARP_WEIGHTS,
): BotPlayer {
  const memory = createMemory(seat);
  return {
    notice: (events, view) => {
      memory.notice(events, view);
    },
    decide: (view) => decide(view, seat, random, weights, memory),
  };
}

function decide(
  view: BotView,
  seat: SeatId,
  random: Random,
  w: Weights,
  memory: Memory,
): Action | null {
  const { turn, me } = view;
  if (me === undefined || turn.phase === 'GAME_OVER') return null;
  const owed = turn.discardsOwed[seat] ?? 0;
  if (turn.phase === 'DISCARD' ? owed === 0 : turn.activeSeat !== seat) return null;
  const world = worldOf(view, seat, (s) => memory.handOf(view, s));
  // Only the expansions ask anything, and this player does not know them.
  if (turn.phase === 'DECIDE') return null;
  if (turn.phase === 'SETUP') return opening(world, w, random);
  if (turn.phase === 'ROBBER_STEAL') return steal(world, random);
  const judge = judgeOf(world, w);
  switch (turn.phase) {
    case 'DISCARD':
      return discard(judge, owed, random);
    case 'PRE_ROLL': {
      const knight = knightPlay(judge, random);
      return knight !== null && knight.value > score(judge, world)
        ? knight.action
        : { type: 'ROLL_DICE' };
    }
    case 'ROBBER_MOVE':
      return moveRobber(judge, random);
    case 'MAIN':
      return turn.freeRoadsLeft > 0 ? freeRoad(judge) : main(judge, memory, random);
  }
}

function freeRoad(judge: Judge): Action | null {
  const found = freeRoads(judge, judge.world, Math.min(2, judge.world.view.turn.freeRoadsLeft));
  return found === null ? null : { type: 'BUILD_ROAD', edge: found.edge };
}

function main(judge: Judge, memory: Memory, random: Random): Action {
  let action: Action = { type: 'END_TURN' };
  let top = score(judge, judge.world);
  const consider = (next: Action, value: number) => {
    // Chance settles ties, so that games differ.
    const jittered = value + random() * 1e-6;
    if (jittered > top) [action, top] = [next, jittered];
  };
  for (const option of buildOptions(judge.world, memory))
    consider(option.action, score(judge, option.world));
  for (const play of cardPlays(judge, memory, random)) consider(play.action, play.value);
  return action;
}
