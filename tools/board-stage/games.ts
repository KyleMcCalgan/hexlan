import { produce } from 'immer';
import {
  applyAction,
  createGame,
  legalCityVertices,
  legalSettlementVertices,
  legalShipEdges,
  presetConfig,
  type Action,
  type GameState,
} from '../../src/engine';
import { factsOf } from '../../src/engine/placement';
import { Rng, seedToState } from '../../src/engine/rng';
import { boost, randomMove } from '../../src/engine/testing/bot';

// Games to look at: played by themselves up to a point, always the same for the same order.

export interface GameOrder {
  /** A scenario of the Seas rules, or the ordinary game. */
  seas: boolean;
  players: 2 | 3 | 4;
  seed: string;
  /** Ends when this many roads, ships, houses and cities stand. */
  pieces: number;
}

const COLOURS = ['c1', 'c2', 'c3', 'c4'] as const;
const NAMES = ['Ada', 'Ben', 'Caz', 'Dot'];
const SEATS = ['s0', 's1', 's2', 's3'] as const;

/** What moves things on: pieces first, and ships most of all. Trades and cards only hold the game up. */
function nextMove(
  state: GameState,
  rng: Rng,
): { seat: GameState['turn']['activeSeat']; action: Action } {
  const seat = state.turn.activeSeat;
  if (state.turn.phase !== 'MAIN') return randomMove(state, rng);
  const pick = <T>(items: readonly T[]): T | undefined => items[rng.int(items.length)];
  const house = pick(legalSettlementVertices(state, seat, false));
  if (house !== undefined) return { seat, action: { type: 'BUILD_SETTLEMENT', vertex: house } };
  const city = rng.int(3) === 0 ? pick(legalCityVertices(state, seat)) : undefined;
  if (city !== undefined) return { seat, action: { type: 'BUILD_CITY', vertex: city } };
  const ship = rng.int(3) > 0 ? pick(legalShipEdges(factsOf(state), seat)) : undefined;
  if (ship !== undefined) return { seat, action: { type: 'BUILD_SHIP', edge: ship } };
  const move = randomMove(state, rng);
  const built = move.action.type === 'BUILD_ROAD' || move.action.type === 'MOVE_SHIP';
  return built ? move : { seat, action: { type: 'END_TURN' } };
}

export const piecesIn = ({ pieces }: GameState) =>
  [pieces.roads, pieces.ships ?? {}, pieces.buildings].reduce(
    (sum, all) => sum + Object.keys(all).length,
    0,
  );

export function playedGame({ seas, players, seed, pieces }: GameOrder): GameState {
  const config = {
    ...presetConfig('standard', players),
    ...(seas ? { seas: { scenario: 'shores' as const, ships: 15 }, victoryTarget: 14 } : {}),
  };
  const seats = SEATS.slice(0, players).map((id, i) => ({
    id,
    name: NAMES[i] ?? '',
    colour: COLOURS[i] ?? 'c1',
  }));
  const rng = new Rng(seedToState(`${seed} moves`));
  let state = createGame(config, seed, seats);
  for (let i = 0; i < 4000 && state.winner === null && piecesIn(state) < pieces; i += 1) {
    if (state.turn.phase === 'PRE_ROLL') state = boost(state, rng);
    const { seat, action } = nextMove(state, rng);
    const r = applyAction(state, action, seat);
    if (r.ok) state = r.state;
    else if (state.turn.phase === 'MAIN') {
      const ended = applyAction(state, { type: 'END_TURN' }, state.turn.activeSeat);
      if (ended.ok) state = ended.state;
    }
  }
  return state;
}

/** The same game in the middle of a player's turn, with a full hand. */
export const inTurnOf = (state: GameState, seat: GameState['turn']['activeSeat']): GameState =>
  produce(state, (next) => {
    next.turn.phase = 'MAIN';
    next.turn.activeSeat = seat;
    next.turn.setupStep = null;
    next.turn.freeRoadsLeft = 0;
    delete next.turn.shipsBuilt;
    delete next.turn.shipMoved;
    const me = next.seats[seat];
    if (me !== undefined) me.hand = { brick: 2, lumber: 3, wool: 2, grain: 2, ore: 1 };
  });
