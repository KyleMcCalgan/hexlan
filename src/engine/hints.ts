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
import type { GameView } from './schemas';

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

/** A view without the seed is enough for every hint: the computer opponent gets no more (ADR-012). */
type SeedlessView = Omit<GameView, 'seed'>;

export function factsOfView(view: SeedlessView): Facts {
  const seat = (id: SeatId) => view.seats[id];
  return {
    pieces: view.pieces,
    board: view.board,
    config: view.config,
    robberHex: view.robberHex,
    seatOrder: view.seatOrder,
    remaining: (id) => seat(id)?.remaining ?? { roads: 0, settlements: 0, cities: 0 },
    cards: (id) => seat(id)?.handCount ?? 0,
    vp: (id) => seat(id)?.publicVp ?? 0,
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
  else if (t.phase !== 'GAME_OVER') hints.waitingFor = [t.activeSeat];
  if (!myTurn) return hints;

  switch (t.phase) {
    case 'SETUP':
      if (t.setupStep?.expecting === 'settlement') {
        hints.settlementVertices = legalSettlementVertices(f, me, true);
      } else if (t.setupStep !== null) {
        hints.roadEdges = legalRoadEdges(f, me, t.setupStep.lastSettlement);
      }
      break;
    case 'PRE_ROLL':
      hints.canRoll = true;
      if (view.me?.devCards.some((c) => c.type === 'knight' && c.playable) === true)
        hints.playableCards = ['knight'];
      break;
    case 'ROBBER_MOVE':
      hints.robberHexes = legalRobberHexes(f, me);
      break;
    case 'ROBBER_STEAL':
      hints.stealTargets = [...t.stealTargets];
      break;
    case 'MAIN': {
      const free = t.freeRoadsLeft > 0;
      hints.placingFreeRoad = free;
      if (free || afford(COSTS.road)) hints.roadEdges = legalRoadEdges(f, me);
      if (!free) {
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

/** Seats that would be robbed if the robber moved to `hex` (public information only). */
export function victimsAt(view: SeedlessView, hex: HexId): SeatId[] {
  const me = view.forSeat === 'public' ? view.turn.activeSeat : view.forSeat;
  return stealVictims(factsOfView(view), hex, me);
}
