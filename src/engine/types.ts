import type { GameConfig } from './config';
import type { Board } from './board/generate';
import type { FlowStep } from './flow';
import type { ColourId, DevCardType, EdgeId, Hand, HexId, SeatId, VertexId } from './ids';

/** The authoritative game state: host only (docs/03-game-engine/game-state.md). Plain JSON. */
export type TurnPhase =
  | 'SETUP'
  | 'PRE_ROLL'
  | 'DISCARD'
  | 'ROBBER_MOVE'
  | 'ROBBER_STEAL'
  | 'MAIN'
  | 'DECIDE'
  | 'GAME_OVER';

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
  /** With the Seas rules. */
  ships?: number | undefined;
}

/** Points that do not follow from the pieces on the board, by where they come from (ADR-016). */
export type BonusSource = 'islands';
export type BonusVp = Partial<Record<BonusSource, number>>;

export interface SeatState {
  id: SeatId;
  name: string;
  colour: ColourId;
  hand: Hand;
  devCards: DevCardEntry[];
  playedKnights: number;
  remaining: Remaining;
  longestRoadLength: number;
  bonusVp?: BonusVp | undefined;
  /** Islands this player has had points for, by their letter on the scenario's map. */
  islands?: string[] | undefined;
  /** With the published rules for two: trade tokens, and played Knights given away for them. */
  tokens?: number | undefined;
  knightsRetired?: number | undefined;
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
  /** What is still to be done before the turn goes on. */
  flow?: FlowStep[] | undefined;
  /** Ships that came into the game this turn: they stay where they are until the next. */
  shipsBuilt?: EdgeId[] | undefined;
  shipMoved?: true | undefined;
  /** With the published rules for two: the first of the two rolls of a turn, and what was done once in it. */
  firstRoll?: [number, number] | undefined;
  tokenUsed?: true | undefined;
  knightRetired?: true | undefined;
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
  /** Null off the board, where only an expansion can send it. */
  robberHex: HexId | null;
  /** With the Seas rules: where the pirate is, or null at the edge of the map. */
  pirateHex?: HexId | null | undefined;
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
    ships?: Record<EdgeId, SeatId> | undefined;
  };
  awards: Awards;
  pendingTrade: TradeOffer | null;
  winner: SeatId | null;
}
