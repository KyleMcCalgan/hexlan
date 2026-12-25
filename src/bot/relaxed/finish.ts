// The last points: whatever is nearest, so that it does finish games.
import { COSTS, canPay, type Action, type Hand } from '../../engine';
import { goalsOf, type Goal } from '../know/goals';
import { incomeOf, ratesOf } from '../know/income';
import { turnPlans } from '../know/plans';
import { waysToWin } from '../know/points';
import { rollsUntil } from '../know/time';
import { unseenCards } from '../know/unseen';
import type { Position } from '../position';
import { best } from '../shared';
import { mayPlay } from './cards';
import { mayTrade, type Traded } from './trade';
import type { RelaxedWeights } from './weights';

export function finishing(p: Position, w: RelaxedWeights): boolean {
  const { points } = waysToWin(p.view, p.seat);
  return points * w.finishOf >= w.finishFrom * p.view.config.victoryTarget;
}

const gain = (goals: readonly Goal[]) => goals.reduce((n, g) => n + g.points, 0);

/** Points that can be had this turn, trading included: the first step to them. */
function now(p: Position, goals: readonly Goal[], traded: Traded): Action | null {
  const plans = turnPlans(p.view, p.seat, p.hand, goals).filter(
    (plan) => gain(plan.goals) > 0 && plan.actions.every((a) => mayTrade(traded, a)),
  );
  // Most points, then the fewest steps.
  const found = best(plans, (plan) => 100 * gain(plan.goals) - plan.actions.length, p.random);
  return found?.actions[0] ?? null;
}

/** The goal that brings a point soonest, a card from the deck counted by its chance of one. */
function easiest(p: Position, goals: readonly Goal[]): Goal | null {
  const income = incomeOf(p.view, p.seat, { robber: 'ignored' });
  const rates = ratesOf(p.view, p.seat);
  const { chance } = unseenCards(p.view);
  const worth = (g: Goal) =>
    g.kind === 'devCard' ? chance.victory_point + chance.knight / 2 : g.points;
  const open = goals.filter((g) => worth(g) > 0);
  return best(open, (g) => -(rollsUntil(p.hand, income, rates, g.cost) + 1) / worth(g), p.random);
}

/** A card bought from what the goal does not need. */
const spare = (p: Position, goal: Goal): Hand | null =>
  canPay(p.hand, COSTS.devCard) &&
  canPay(p.hand, {
    ore: goal.cost.ore > 0 ? goal.cost.ore + 1 : 0,
    grain: goal.cost.grain > 0 ? goal.cost.grain + 1 : 0,
    wool: goal.cost.wool > 0 ? goal.cost.wool + 1 : 0,
  })
    ? p.hand
    : null;

/**
 * The next step to the last points. `undefined`: nothing special, go on as ever; `null`: wait, the cards are for the
 * goal.
 */
export function finishMove(p: Position, traded: Traded): Action | null | undefined {
  const goals = goalsOf(p.view, p.seat);
  const direct = now(p, goals, traded);
  if (direct !== null) return direct;
  const goal = easiest(p, goals);
  if (goal === null) return undefined;
  if (goal.kind === 'largestArmy' && mayPlay(p, 'knight')) return { type: 'PLAY_KNIGHT' };
  const cards = goal.kind === 'devCard' || goal.kind === 'largestArmy';
  if (p.view.devDeckCount > 0 && canPay(p.hand, COSTS.devCard) && (cards || spare(p, goal)))
    return { type: 'BUY_DEV_CARD' };
  const [edge] = goal.roads;
  if (edge !== undefined && canPay(p.hand, COSTS.road)) return { type: 'BUILD_ROAD', edge };
  return cards ? undefined : null;
}
