import type { GameConfig } from './config';
import type { Board } from './board/generate';
import type { ColourId, DevCardType, EdgeId, Hand, HexId, SeatId, VertexId } from './ids';

/** The authoritative game state: host only (docs/03-game-engine/game-state.md). Plain JSON. */
export type TurnPhase =
  'SETUP' | 'PRE_ROLL' | 'DISCARD' | 'ROBBER_MOVE' | 'ROBBER_STEAL' | 'MAIN' | 'GAME_OVER';

export interface SeatSetup {
  id: SeatId;
  name: string;
  colour: ColourId;
}

export interface DevCardEntry {
  type: DevCardType;
  boughtOnTurn: number;
  played: boolean;
}

export interface Remaining {
  roads: number;
  settlements: number;
  cities: number;
}

export interface SeatState {
  id: SeatId;
  name: string;
  colour: ColourId;
  hand: Hand;
  devCards: DevCardEntry[];
  playedKnights: number;
  remaining: Remaining;
  longestRoadLength: number;
}

export interface SetupStep {
  round: 1 | 2;
  /** Position within the round (0-based, in placement order). */
  index: number;
  expecting: 'settlement' | 'road';
  lastSettlement: VertexId | null;
}

export interface TurnState {
  /** 0 during setup; the first normal turn is 1. */
  turnNumber: number;
  activeSeat: SeatId;
  phase: TurnPhase;
  /** Where to go after the robber flow: set while ROBBER_MOVE / ROBBER_STEAL / DISCARD. */
  resumePhase: 'PRE_ROLL' | 'MAIN' | null;
  diceRolled: boolean;
  lastRoll: [number, number] | null;
  devCardPlayedThisTurn: boolean;
  freeRoadsLeft: number;
  discardsOwed: Partial<Record<SeatId, number>>;
  stealTargets: SeatId[];
  setupStep: SetupStep | null;
}

export interface TradeOffer {
  id: string;
  from: SeatId;
  give: Hand;
  want: Hand;
  to: SeatId[];
  responses: Partial<Record<SeatId, 'accept' | 'decline'>>;
}

export interface Building {
  seat: SeatId;
  kind: 'settlement' | 'city';
}

export interface Awards {
  longestRoad: { holder: SeatId | null; length: number };
  largestArmy: { holder: SeatId | null; size: number };
}

export interface GameState {
  schema: 1;
  rulesVersion: number;
  config: GameConfig;
  seed: string;
  /** SECRET. */
  rng: { s: [number, number, number, number] };
  stateVersion: number;
  board: Board;
  robberHex: HexId;
  seats: Partial<Record<SeatId, SeatState>>;
  seatOrder: SeatId[];
  bank: Hand;
  /** SECRET. The top card is the last element. */
  devDeck: DevCardType[];
  /** Played cards, public. */
  devDiscard: DevCardType[];
  turn: TurnState;
  pieces: {
    roads: Record<EdgeId, SeatId>;
    buildings: Record<VertexId, Building>;
  };
  awards: Awards;
  pendingTrade: TradeOffer | null;
  winner: SeatId | null;
}

/** The pieces each seat starts with. */
export const PIECE_LIMITS: Remaining = { roads: 15, settlements: 5, cities: 4 };
