import { hasFog, seenBoard } from './fog';
import { openQuestions } from './flow';
import { hashValue } from './hash';
import type { DevCardType, SeatId } from './ids';
import type { GameEvent, GameView, PublicSeat } from './schemas';
import { hiddenVpCards, publicVp, totalVp } from './scoring';
import { seatOf } from './seats';
import { omitKey } from './util';
import type { GameState } from './types';

/**
 * The only way to produce data for a client (docs/03-game-engine/game-state.md). Built field by
 * field from an allow-list: a new state field is invisible until it is added here with a test.
 * With fog the board is the one the players have found, and the seed is left out: the whole island follows from it.
 * Never included: `rng`, the deck's contents, other seats' hands or unplayed development cards.
 */
export function projectFor(state: GameState, viewer: SeatId | 'public'): GameView {
  const questions = openQuestions(state);
  const seats: GameView['seats'] = {};
  for (const id of state.seatOrder) {
    const seat = seatOf(state, id);
    const pub: PublicSeat = {
      id,
      name: seat.name,
      colour: seat.colour,
      handCount: Object.values(seat.hand).reduce((a, n) => a + n, 0),
      devCardCount: seat.devCards.filter((c) => !c.played).length,
      playedKnights: seat.playedKnights,
      remaining: { ...seat.remaining },
      publicVp: publicVp(state, seat),
      longestRoadLength: seat.longestRoadLength,
      playedDevCards: seat.devCards.filter((c) => c.played).map((c) => c.type),
      ...(seat.bonusVp === undefined ? {} : { bonusVp: { ...seat.bonusVp } }),
      ...(seat.islands === undefined ? {} : { islands: [...seat.islands] }),
      ...(seat.tokens === undefined ? {} : { tokens: seat.tokens }),
    };
    seats[id] = pub;
  }

  const view: GameView = {
    schema: 1,
    rulesVersion: state.rulesVersion,
    stateVersion: state.stateVersion,
    forSeat: viewer,
    config: state.config,
    seed: hasFog(state.config.board) ? '' : state.seed,
    board: seenBoard(state),
    robberHex: state.robberHex,
    ...(state.pirateHex === undefined ? {} : { pirateHex: state.pirateHex }),
    seatOrder: [...state.seatOrder],
    seats,
    bankCounts: { ...state.bank },
    devDeckCount: state.devDeck.length,
    pieces: {
      roads: { ...state.pieces.roads },
      buildings: Object.fromEntries(
        Object.entries(state.pieces.buildings).map(([v, b]) => [v, { seat: b.seat, kind: b.kind }]),
      ),
      ...(state.pieces.ships === undefined ? {} : { ships: { ...state.pieces.ships } }),
    },
    awards: {
      longestRoad: { ...state.awards.longestRoad },
      largestArmy: { ...state.awards.largestArmy },
    },
    turn: {
      turnNumber: state.turn.turnNumber,
      activeSeat: state.turn.activeSeat,
      phase: state.turn.phase,
      resumePhase: state.turn.resumePhase,
      diceRolled: state.turn.diceRolled,
      lastRoll: state.turn.lastRoll === null ? null : [...state.turn.lastRoll],
      devCardPlayedThisTurn: state.turn.devCardPlayedThisTurn,
      freeRoadsLeft: state.turn.freeRoadsLeft,
      discardsOwed: { ...state.turn.discardsOwed },
      stealTargets: [...state.turn.stealTargets],
      setupStep: state.turn.setupStep === null ? null : { ...state.turn.setupStep },
      ...(questions.length === 0 ? {} : { questions: questions.map((q) => ({ ...q })) }),
      ...(state.turn.shipsBuilt === undefined ? {} : { shipsBuilt: [...state.turn.shipsBuilt] }),
      ...(state.turn.shipMoved === undefined ? {} : { shipMoved: true }),
      ...(state.turn.firstRoll === undefined ? {} : { firstRoll: [...state.turn.firstRoll] }),
      ...(state.turn.tokenUsed === undefined ? {} : { tokenUsed: true }),
      ...(state.turn.knightRetired === undefined ? {} : { knightRetired: true }),
    },
    pendingTrade:
      state.pendingTrade === null
        ? null
        : {
            id: state.pendingTrade.id,
            from: state.pendingTrade.from,
            give: { ...state.pendingTrade.give },
            want: { ...state.pendingTrade.want },
            to: [...state.pendingTrade.to],
            responses: { ...state.pendingTrade.responses },
          },
    winner: state.winner,
  };

  if (viewer !== 'public' && state.seats[viewer] !== undefined) {
    const mine = seatOf(state, viewer);
    const activeNow = state.turn.activeSeat === viewer && !state.turn.devCardPlayedThisTurn;
    view.me = {
      hand: { ...mine.hand },
      devCards: mine.devCards.map((c) => ({
        type: c.type,
        played: c.played,
        boughtThisTurn: c.boughtOnTurn >= state.turn.turnNumber,
        playable:
          activeNow &&
          !c.played &&
          c.type !== ('victory_point' satisfies DevCardType) &&
          c.boughtOnTurn < state.turn.turnNumber,
      })),
      totalVp: totalVp(state, mine),
    };
  }
  if (state.winner !== null) {
    view.revealed = {};
    for (const id of state.seatOrder)
      view.revealed[id] = { hiddenVpCards: hiddenVpCards(seatOf(state, id)) };
  }
  return view;
}

/**
 * What a seat may see of an event (game-state.md, "Log and event redaction"). The engine emits the
 * full event; hidden details are stripped for everyone who was not a party to them.
 */
export function projectEventFor(event: GameEvent, viewer: SeatId | 'public'): GameEvent | null {
  switch (event.type) {
    case 'STOLEN':
      return viewer === event.from || viewer === event.to ? event : omitKey(event, 'card');
    case 'CARDS_MOVED':
      return viewer === event.from || viewer === event.to ? event : omitKey(event, 'cards');
    case 'DISCARDED':
      return viewer === event.seat ? event : omitKey(event, 'cards');
    case 'DEV_CARD_BOUGHT':
      return viewer === event.seat ? event : omitKey(event, 'card');
    default:
      return event;
  }
}

export function hashView(view: GameView): string {
  return hashValue(view);
}
