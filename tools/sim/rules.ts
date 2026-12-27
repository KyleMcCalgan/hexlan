import {
  CONFIG_RANGES,
  SUPPLY_RANGES,
  maxVictoryTarget,
  parseGameConfig,
  type GameConfig,
  type GameState,
  type Supplies,
} from '../../src/engine';
import { computerGameConfig } from '../../src/session/computer';
import { SHAPES, drawnMap } from '../../tests/kit/map-kit';

/** One set of rules to simulate. */
export interface RuleSet {
  name: string;
  config: GameConfig;
  /** Alters the created game where the rules cannot say what is wanted. */
  prepare?: (state: GameState) => GameState;
}

function rules(name: string, over: Partial<GameConfig>): RuleSet {
  const parsed = parseGameConfig({ ...computerGameConfig(), ...over });
  if (!parsed.ok) throw new Error(`sim: rules ${name}: ${JSON.stringify(parsed.issues)}`);
  return { name, config: parsed.config };
}

function supplies(name: string, end: 'min' | 'max'): RuleSet {
  const amounts: Supplies = {
    bank: SUPPLY_RANGES.bank[end],
    roads: SUPPLY_RANGES.roads[end],
    settlements: SUPPLY_RANGES.settlements[end],
    cities: SUPPLY_RANGES.cities[end],
    deck: SUPPLY_RANGES.deck[end],
  };
  const { victoryTarget } = computerGameConfig();
  return rules(name, {
    supplies: amounts,
    victoryTarget: Math.min(victoryTarget, maxVictoryTarget(amounts)),
  });
}

function onMap(name: string, tiles: readonly string[], ports: number): RuleSet {
  const base = computerGameConfig().board;
  const map = drawnMap(name.slice(0, 1), name, tiles, ports);
  return rules(name, { board: { ...base, layout: 'custom', map } });
}

/**
 * Terrain is drawn in fixed shares, so no configuration leaves a resource out. The created board is altered instead:
 * every hill becomes pasture, and brick can only be had from the bank.
 */
function withoutBrick(state: GameState): GameState {
  const hexes = Object.fromEntries(
    Object.entries(state.board.hexes).map(([id, cell]) => [
      id,
      cell.terrain === 'hills' ? { ...cell, terrain: 'pasture' as const } : cell,
    ]),
  );
  return { ...state, board: { ...state.board, hexes } };
}

export const STANDARD = rules('standard', {});

/** The standard computer game first, then the other rules of every full run (BOT-M1 step 5). */
export const RULE_SETS: readonly RuleSet[] = [
  STANDARD,
  rules('points5', { victoryTarget: 5 }),
  rules('points10', { victoryTarget: 10 }),
  rules('pointsMax', {
    victoryTarget: Math.min(
      CONFIG_RANGES.victoryTarget.max,
      maxVictoryTarget(computerGameConfig().supplies),
    ),
  }),
  rules('fixedHand', {
    startingMode: 'fixedHand',
    fixedHand: { brick: 2, lumber: 2, wool: 2, grain: 2, ore: 0 },
  }),
  rules('robberAnywhere', { friendlyRobber: false }),
  rules('terrainApart', {
    board: { layout: 'random', balance: 'strict', harbours: 'frame', terrainApart: true },
  }),
  rules('equalNumbersTouch', {
    board: { layout: 'random', balance: 'standard', harbours: 'frame' },
  }),
  rules('harbourRates', { portRates: { generic: 2, specific: 1 } }),
  supplies('fewSupplies', 'min'),
  supplies('manySupplies', 'max'),
  onMap('islands', SHAPES.islands, 9),
  onMap('noHarbours', SHAPES.standard, 0),
  { ...rules('noBrick', {}), prepare: withoutBrick },
];

export function ruleSet(name: string): RuleSet {
  const found = RULE_SETS.find((r) => r.name === name);
  if (found === undefined) throw new Error(`sim: no rules called ${name}`);
  return found;
}
