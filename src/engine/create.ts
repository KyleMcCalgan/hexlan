import { generateBoard } from './board/generate';
import { topology } from './board/topology';
import type { GameConfig } from './config';
import { emptyHand, handOf } from './hand';
import { DEV_CARD_TYPES, RESOURCES, type DevCardType, type SeatId } from './ids';
import { Rng, seedToState } from './rng';
import { PIECE_LIMITS, type GameState, type SeatSetup, type SeatState } from './types';
import { RULES_VERSION } from './version';

const DEV_DECK_COUNTS: Record<DevCardType, number> = {
  knight: 14,
  victory_point: 5,
  road_building: 2,
  year_of_plenty: 2,
  monopoly: 2,
};

/**
 * Builds the starting state (docs/03-game-engine/engine-overview.md). Everything random comes from
 * the seed: board, seat order (when `seatOrderMode` is 'random') and the development deck.
 */
export function createGame(config: GameConfig, seed: string, players: SeatSetup[]): GameState {
  const rng = new Rng(seedToState(seed));
  const board = generateBoard(rng, config.board);
  const ids = players.map((p) => p.id);
  const seatOrder: SeatId[] = config.seatOrderMode === 'random' ? rng.shuffle(ids) : ids;
  const deck: DevCardType[] = [];
  for (const type of DEV_CARD_TYPES) {
    for (let i = 0; i < DEV_DECK_COUNTS[type]; i += 1) deck.push(type);
  }
  const devDeck = rng.shuffle(deck);

  const start = config.startingMode === 'fixedHand' ? handOf(config.fixedHand ?? {}) : emptyHand();
  const bank = emptyHand();
  const seats: GameState['seats'] = {};
  for (const r of RESOURCES) bank[r] = 19 - start[r] * players.length;
  for (const p of players) {
    const seat: SeatState = {
      id: p.id,
      name: p.name,
      colour: p.colour,
      hand: { ...start },
      devCards: [],
      playedKnights: 0,
      remaining: { ...PIECE_LIMITS },
      longestRoadLength: 0,
    };
    seats[p.id] = seat;
  }
  const desert = topology().hexes.find((h) => board.hexes[h]?.terrain === 'desert') ?? 'h0,0';
  return {
    schema: 1,
    rulesVersion: RULES_VERSION,
    config,
    seed,
    rng: { s: rng.state() },
    stateVersion: 0,
    board,
    robberHex: desert,
    seats,
    seatOrder,
    bank,
    devDeck,
    devDiscard: [],
    turn: {
      turnNumber: 0,
      activeSeat: seatOrder[0] ?? 's0',
      phase: 'SETUP',
      resumePhase: null,
      diceRolled: false,
      lastRoll: null,
      devCardPlayedThisTurn: false,
      freeRoadsLeft: 0,
      discardsOwed: {},
      stealTargets: [],
      setupStep: { round: 1, index: 0, expecting: 'settlement', lastSettlement: null },
    },
    pieces: { roads: {}, buildings: {} },
    awards: { longestRoad: { holder: null, length: 0 }, largestArmy: { holder: null, size: 0 } },
    pendingTrade: null,
    winner: null,
  };
}
