import { neutralPlaces, robberHomes, tokenCost, type NeutralPlace } from './duel/places';
import { isDuel, neutralRemaining } from './duel/seats';
import { COSTS, canPay } from './hand';
import {
  RESOURCES,
  type DevCardType,
  type EdgeId,
  type HexId,
  type Resource,
  type SeatId,
  type VertexId,
} from './ids';
import {
  bankRate,
  legalCityVertices,
  legalRobberHexes,
  legalRoadEdges,
  legalSettlementVertices,
  stealVictims,
  type Facts,
} from './placement';
import type { Question } from './flow';
import type { GameView } from './schemas';
import {
  legalPirateHexes,
  legalShipEdges,
  movableShips,
  pirateVictims,
  shipTargets,
} from './seas/ships';

/**
 * What a seat can do right now, worked out from its own view with the same placement predicates the
 * host's engine uses. The UI reads this to highlight legal spots and enable buttons; the host's
 * engine still judges every action. Nothing here needs another seat's private data.
 */
export interface GameHints {
  /** The viewing seat, or null for a spectator view. */
  seat: SeatId | null;
  myTurn: boolean;
  canRoll: boolean;
  canEndTurn: boolean;
  canBuyDevCard: boolean;
  /** Places the seat may put a piece or the robber right now. */
  settlementVertices: VertexId[];
  cityVertices: VertexId[];
  roadEdges: EdgeId[];
  /** With the Seas rules: new ships, and ships that may be moved (`shipTargetsIn` says where to). */
  shipEdges: EdgeId[];
  movableShips: EdgeId[];
  /** Null is the edge of the map. */
  pirateHexes: (HexId | null)[];
  /** What this seat is asked right now. */
  questions: Question[];
  /** Where a neutral piece may go, when that is asked. */
  neutralPlaces: NeutralPlace[];
  /** With the published rules for two: what can be done with trade tokens now. */
  duel: DuelHints | null;
  robberHexes: HexId[];
  stealTargets: SeatId[];
  /** Cards this seat must discard now (0 when none). */
  discardOwed: number;
  /** The bank rate for giving each resource. */
  bankRates: Record<Resource, number>;
  /** Non-victory development cards that could be played now. */
  playableCards: DevCardType[];
  /** True when the first thing to do is place a free road (Road Building). */
  placingFreeRoad: boolean;
  /** Seats the game is waiting for right now. */
  waitingFor: SeatId[];
}

export interface DuelHints {
  /** Tokens that either action costs now. */
  cost: number;
  canTrade: boolean;
  /** Where the robber can be sent; null is off the board. Empty when that cannot be done. */
  robberHomes: (HexId | null)[];
  canRetireKnight: boolean;
}

/** A view without the seed is enough for every hint: the computer opponent gets no more (ADR-012). */
type SeedlessView = Omit<GameView, 'seed'>;

export function factsOfView(view: SeedlessView): Facts {
  const seat = (id: SeatId) => view.seats[id];
  return {
    pieces: view.pieces,
    board: view.board,
    config: view.config,
    robberHex: view.robberHex,
    pirateHex: view.pirateHex,
    turn: view.turn,
    seatOrder: view.seatOrder,
    remaining: (id) => seat(id)?.remaining ?? neutralRemaining(view, id),
    cards: (id) => seat(id)?.handCount ?? 0,
    vp: (id) => seat(id)?.publicVp ?? Infinity,
  };
}

export function hintsFromView(view: SeedlessView): GameHints {
  const f = factsOfView(view);
  const me = view.forSeat === 'public' ? null : view.forSeat;
  const t = view.turn;
  const myTurn = me !== null && t.activeSeat === me && t.phase !== 'GAME_OVER';
  const hand = view.me?.hand;
  const afford = (cost: Parameters<typeof canPay>[1]) => hand !== undefined && canPay(hand, cost);
  const hints: GameHints = {
    seat: me,
    myTurn,
    canRoll: false,
    canEndTurn: false,
    canBuyDevCard: false,
    settlementVertices: [],
    cityVertices: [],
    roadEdges: [],
    shipEdges: [],
    movableShips: [],
    pirateHexes: [],
    questions: t.questions?.filter((q) => q.seat === me) ?? [],
    neutralPlaces: [],
    duel: null,
    robberHexes: [],
    stealTargets: [],
    discardOwed: me === null ? 0 : (t.discardsOwed[me] ?? 0),
    bankRates: { brick: 4, lumber: 4, wool: 4, grain: 4, ore: 4 },
    playableCards: [],
    placingFreeRoad: false,
    waitingFor: [],
  };
  if (me === null) return hints;
  hints.bankRates = Object.fromEntries(RESOURCES.map((r) => [r, bankRate(f, me, r)])) as Record<
    Resource,
    number
  >;
  if (t.phase === 'DISCARD') hints.waitingFor = Object.keys(t.discardsOwed) as SeatId[];
  else if (t.phase === 'DECIDE')
    hints.waitingFor = view.seatOrder.filter((id) => t.questions?.some((q) => q.seat === id));
  else if (t.phase !== 'GAME_OVER') hints.waitingFor = [t.activeSeat];
  if (!myTurn) return hints;
  hints.neutralPlaces = hints.questions.flatMap((q) =>
    q.kind === 'neutral' ? neutralPlaces(f, q.piece) : [],
  );
  hints.duel = duelHints(view, f, me);

  switch (t.phase) {
    case 'SETUP':
      if (t.setupStep?.expecting === 'settlement') {
        hints.settlementVertices = legalSettlementVertices(f, me, true);
      } else if (t.setupStep !== null) {
        hints.roadEdges = legalRoadEdges(f, me, t.setupStep.lastSettlement);
        hints.shipEdges = legalShipEdges(f, me, t.setupStep.lastSettlement);
      }
      break;
    case 'PRE_ROLL':
      hints.canRoll = true;
      if (view.me?.devCards.some((c) => c.type === 'knight' && c.playable) === true)
        hints.playableCards = ['knight'];
      break;
    case 'ROBBER_MOVE':
      hints.robberHexes = legalRobberHexes(f, me);
      hints.pirateHexes = legalPirateHexes(f, me);
      break;
    case 'ROBBER_STEAL':
      hints.stealTargets = [...t.stealTargets];
      break;
    case 'MAIN': {
      const free = t.freeRoadsLeft > 0;
      hints.placingFreeRoad = free;
      if (free || afford(COSTS.road)) hints.roadEdges = legalRoadEdges(f, me);
      if (free || afford(COSTS.ship)) hints.shipEdges = legalShipEdges(f, me);
      if (!free) {
        hints.movableShips = movableShips(f, me);
        if (afford(COSTS.settlement))
          hints.settlementVertices = legalSettlementVertices(f, me, false);
        if (afford(COSTS.city)) hints.cityVertices = legalCityVertices(f, me);
        hints.canEndTurn = true;
        hints.canBuyDevCard = afford(COSTS.devCard) && view.devDeckCount > 0;
        hints.playableCards = [
          ...new Set(
            (view.me?.devCards ?? [])
              .filter((c) => c.playable && c.type !== 'victory_point')
              .map((c) => c.type),
          ),
        ] as DevCardType[];
      }
      break;
    }
    default:
      break;
  }
  return hints;
}

function duelHints(view: SeedlessView, f: Facts, me: SeatId): DuelHints | null {
  if (!isDuel(view)) return null;
  const { phase, freeRoadsLeft, tokenUsed, knightRetired } = view.turn;
  const free = (phase === 'PRE_ROLL' || phase === 'MAIN') && freeRoadsLeft === 0;
  const cost = tokenCost(f, me);
  const other = view.seatOrder.find((id) => id !== me);
  const canSpend = free && tokenUsed !== true && (view.seats[me]?.tokens ?? 0) >= cost;
  return {
    cost,
    canTrade: canSpend && other !== undefined && f.cards(other) > 0,
    robberHomes: canSpend ? robberHomes(f) : [],
    canRetireKnight: free && knightRetired !== true && (view.seats[me]?.playedKnights ?? 0) > 0,
  };
}

/** Where this ship of the viewing seat can be moved to. */
export function shipTargetsIn(view: SeedlessView, from: EdgeId): EdgeId[] {
  return view.forSeat === 'public' ? [] : shipTargets(factsOfView(view), view.forSeat, from);
}

/** Seats that the pirate would take a card from on this hex. */
export function pirateVictimsAt(view: SeedlessView, hex: HexId | null): SeatId[] {
  const me = view.forSeat === 'public' ? view.turn.activeSeat : view.forSeat;
  return pirateVictims(factsOfView(view), hex, me);
}

/** Seats that would be robbed if the robber moved to `hex` (public information only). */
export function victimsAt(view: SeedlessView, hex: HexId): SeatId[] {
  const me = view.forSeat === 'public' ? view.turn.activeSeat : view.forSeat;
  return stealVictims(factsOfView(view), hex, me);
}
