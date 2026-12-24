import { botViewOf, type BotView } from '../../../src/bot';
import {
  longestRoadLength,
  projectFor,
  topology,
  type Board,
  type DevCardType,
  type GameState,
  type Hand,
  type SeatId,
  type Terrain,
} from '../../../src/engine';
import { newGame } from '../positions';

/** The middle hex's corners, clockwise from the north; `ring[i]` joins `c[i]` and `c[i + 1]`. */
export const c = ['v0,0N', 'v1,-1S', 'v0,1N', 'v0,0S', 'v-1,1N', 'v0,-1S'] as const;
export const ring = ['e0,0NE', 'e0,0E', 'e0,0SE', 'e-1,1NE', 'e-1,0E', 'e0,-1SE'] as const;

export interface Setup {
  /** Tiles that produce; all other land is desert. */
  tiles?: Record<string, [Terrain, number]>;
  /** The land, when it is not the standard island. */
  land?: string[];
  harbours?: Board['harbours'];
  robber?: string;
  houses?: Partial<Record<SeatId, readonly string[]>>;
  cities?: Partial<Record<SeatId, readonly string[]>>;
  roads?: Partial<Record<SeatId, readonly string[]>>;
  hand?: Partial<Record<SeatId, Partial<Hand>>>;
  /** Unplayed cards. */
  cards?: Partial<Record<SeatId, DevCardType[]>>;
  knights?: Partial<Record<SeatId, number>>;
  left?: Partial<Record<SeatId, Partial<{ roads: number; settlements: number; cities: number }>>>;
  bank?: Partial<Hand>;
  deck?: DevCardType[];
  change?: (state: GameState) => void;
}

/** A hand-made position in the main phase of seat s0. */
export function position(setup: Setup = {}): GameState {
  const state = structuredClone(newGame('know-kit-1'));
  const land = setup.land ?? topology().hexes;
  state.board = {
    hexes: Object.fromEntries(
      land.map((h) => {
        const tile = setup.tiles?.[h];
        return [h, { terrain: tile?.[0] ?? 'desert', token: tile?.[1] ?? null }];
      }),
    ),
    harbours: setup.harbours ?? [],
  };
  state.robberHex = setup.robber ?? [...land].reverse().find((h) => !setup.tiles?.[h]) ?? '';
  state.turn = { ...state.turn, phase: 'MAIN', activeSeat: 's0', setupStep: null, turnNumber: 9 };
  for (const id of ['s0', 's1'] as const) {
    const seat = state.seats[id];
    if (seat === undefined) continue;
    for (const [kind, list] of [
      ['settlement', setup.houses?.[id] ?? []],
      ['city', setup.cities?.[id] ?? []],
    ] as const) {
      for (const v of list) state.pieces.buildings[v] = { seat: id, kind };
      if (kind === 'city') seat.remaining.cities -= list.length;
      else seat.remaining.settlements -= list.length;
    }
    for (const e of setup.roads?.[id] ?? []) state.pieces.roads[e] = id;
    seat.remaining.roads -= setup.roads?.[id]?.length ?? 0;
    Object.assign(seat.remaining, setup.left?.[id]);
    Object.assign(seat.hand, setup.hand?.[id]);
    seat.devCards = (setup.cards?.[id] ?? []).map((type) => ({
      type,
      boughtOnTurn: 1,
      played: false,
    }));
    seat.playedKnights = setup.knights?.[id] ?? 0;
    seat.devCards.push(
      ...Array.from({ length: seat.playedKnights }, () => ({
        type: 'knight' as const,
        boughtOnTurn: 1,
        played: true,
      })),
    );
  }
  for (const id of ['s0', 's1'] as const) {
    const seat = state.seats[id];
    if (seat !== undefined) seat.longestRoadLength = longestRoadLength(state, id);
  }
  Object.assign(state.bank, setup.bank);
  if (setup.deck !== undefined) state.devDeck = setup.deck;
  setup.change?.(state);
  return state;
}

export const seen = (state: GameState, seat: SeatId = 's0'): BotView =>
  botViewOf(projectFor(state, seat));
