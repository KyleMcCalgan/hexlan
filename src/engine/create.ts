import { generateBoard } from './board/generate';
import { deckCounts, type GameConfig } from './config';
import { START_TOKENS } from './duel/actions';
import { isDuel, neutralsOf } from './duel/seats';
import { startHex } from './fog';
import { emptyHand, handOf } from './hand';
import { DEV_CARD_TYPES, RESOURCES, type DevCardType, type SeatId } from './ids';
import { Rng, seedToState } from './rng';
import type { GameState, SeatSetup, SeatState } from './types';
import { pirateStart, scenarioBoard } from './seas/board';
import { mapFor, placeMap } from './seas/scenarios';
import { RULES_VERSION } from './version';

/** Where the neutral colours begin on the standard island: two corners inside it, far apart. */
const NEUTRAL_CORNERS = ['v1,-2S', 'v-1,2N'];

function neutralStart(
  config: GameConfig,
  seatOrder: readonly SeatId[],
): GameState['pieces']['buildings'] {
  const { seas } = config;
  const corners =
    seas === undefined
      ? NEUTRAL_CORNERS
      : placeMap(mapFor(seas.scenario, config.playerCount)).neutrals;
  return Object.fromEntries(
    neutralsOf({ config, seatOrder }).flatMap((seat, i) => {
      const at = corners[i];
      return at === undefined ? [] : [[at, { seat, kind: 'settlement' as const }]];
    }),
  );
}

/**
 * Builds the starting state (docs/03-game-engine/engine-overview.md). Everything random comes from
 * the seed: board, seat order (when `seatOrderMode` is 'random') and the development deck.
 */
export function createGame(config: GameConfig, seed: string, players: SeatSetup[]): GameState {
  const rng = new Rng(seedToState(seed));
  const { seas } = config;
  const board =
    seas === undefined
      ? generateBoard(rng, config.board)
      : scenarioBoard(rng, seas.scenario, config.playerCount, config.board);
  const ids = players.map((p) => p.id);
  const seatOrder: SeatId[] = config.seatOrderMode === 'random' ? rng.shuffle(ids) : ids;
  const { supplies } = config;
  const kinds = deckCounts(supplies.deck);
  const deck: DevCardType[] = [];
  for (const type of DEV_CARD_TYPES) {
    for (let i = 0; i < kinds[type]; i += 1) deck.push(type);
  }
  const devDeck = rng.shuffle(deck);

  const start = config.startingMode === 'fixedHand' ? handOf(config.fixedHand ?? {}) : emptyHand();
  const bank = emptyHand();
  const seats: GameState['seats'] = {};
  for (const r of RESOURCES) bank[r] = supplies.bank - start[r] * players.length;
  for (const p of players) {
    const seat: SeatState = {
      id: p.id,
      name: p.name,
      colour: p.colour,
      hand: { ...start },
      devCards: [],
      playedKnights: 0,
      remaining: {
        roads: supplies.roads,
        settlements: supplies.settlements,
        cities: supplies.cities,
        ...(seas === undefined ? {} : { ships: seas.ships }),
      },
      longestRoadLength: 0,
      ...(isDuel({ config }) ? { tokens: START_TOKENS } : {}),
    };
    seats[p.id] = seat;
  }
  return {
    schema: 1,
    rulesVersion: RULES_VERSION,
    config,
    seed,
    rng: { s: rng.state() },
    stateVersion: 0,
    board,
    robberHex: startHex(board),
    ...(seas === undefined ? {} : { pirateHex: pirateStart(seas.scenario, config.playerCount) }),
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
    pieces: {
      roads: {},
      buildings: neutralStart(config, seatOrder),
      ...(seas === undefined ? {} : { ships: {} }),
    },
    awards: { longestRoad: { holder: null, length: 0 }, largestArmy: { holder: null, size: 0 } },
    pendingTrade: null,
    winner: null,
  };
}
