import type { DevCardType, GameEvent, GameView, Resource, SeatId } from '@/engine';
import { robberAt } from '../board/sea';
import { vertexHexIds } from './board-geometry';

// What the screen plays when something happens: a roll, the starting resources, or the robber's move. Worked out from
// the events a seat may see, without React or the page, so it can be tested. The game itself never waits for it.

/**
 * One card on its way to a player. `hex` is the tile it comes from and `from` the player who gives it; without either
 * it is the card shown in the middle.
 */
export interface Flight {
  hex: string | null;
  from?: SeatId;
  seat: SeatId;
  /** Null when this player may not know which card it is. */
  resource: Resource | null;
}

export interface Show {
  /** The version of the game it belongs to. */
  id: number;
  kind: 'roll' | 'start' | 'robber' | 'card' | 'bought' | 'award';
  /** Who caused it. */
  seat: SeatId;
  dice: readonly [number, number] | null;
  /** Tiles to light up. */
  lit: string[];
  steal: { from: SeatId; to: SeatId; card: Resource | null } | null;
  /** The development card this player has just bought. Nobody else learns which one it is. */
  bought: DevCardType | null;
  /** A development card that has been played, and what it brought. */
  played: {
    seat: SeatId;
    card: DevCardType;
    take: readonly Resource[] | null;
    resource: Resource | null;
    /** Cards given up by each player. */
    taken: Partial<Record<SeatId, number>>;
  } | null;
  /** Longest Road or Largest Army has gone to somebody. */
  award: {
    award: 'longestRoad' | 'largestArmy';
    from: SeatId | null;
    to: SeatId;
    size: number;
  } | null;
  flights: Flight[];
}

type Terrain = GameView['board']['hexes'][string]['terrain'];
/** The card a terrain gives, for the pictures only: how many cards there are comes from the event. */
export const CARD_OF: Record<Terrain, Resource | null> = {
  forest: 'lumber',
  pasture: 'wool',
  fields: 'grain',
  hills: 'brick',
  mountains: 'ore',
  desert: null,
  gold: null,
  unknown: null,
};

type Gains = Partial<Record<SeatId, Partial<Record<Resource, number>>>>;

/** Which tile each received card came from. Never more cards than were really given out. */
function flightsFrom(view: GameView, hexes: readonly string[], gains: Gains): Flight[] {
  const left = structuredClone(gains);
  const flights: Flight[] = [];
  const buildings = Object.entries(view.pieces.buildings);
  for (const hex of hexes) {
    const cell = view.board.hexes[hex];
    const resource = cell === undefined ? null : CARD_OF[cell.terrain];
    if (resource === null) continue;
    for (const [vertex, { seat, kind }] of buildings) {
      if (!vertexHexIds(vertex).includes(hex)) continue;
      for (let k = 0; k < (kind === 'city' ? 2 : 1); k += 1) {
        const mine = left[seat];
        const n = mine?.[resource] ?? 0;
        if (mine === undefined || n === 0) break;
        mine[resource] = n - 1;
        flights.push({ hex, seat, resource });
      }
    }
  }
  return flights;
}

/** The gold fields that have just paid this player: those with the number of the last roll beside their buildings. */
function goldOf(view: GameView, seat: SeatId): string[] {
  const roll = view.turn.lastRoll;
  if (roll === null) return [];
  const beside = new Set(
    Object.entries(view.pieces.buildings)
      .filter(([, b]) => b.seat === seat)
      .flatMap(([vertex]) => vertexHexIds(vertex)),
  );
  return Object.entries(view.board.hexes)
    .filter(
      ([hex, cell]) =>
        cell.terrain === 'gold' &&
        cell.token === roll[0] + roll[1] &&
        hex !== view.robberHex &&
        beside.has(hex),
    )
    .map(([hex]) => hex)
    .sort();
}

/** What to play for these new events, or null. `view` is the game after them. */
export function showFrom(events: readonly GameEvent[], view: GameView): Show | null {
  let show = null as Show | null;
  let placedAt: string | null = null;
  // The robber took something if it was the last of the two to move: a Knight or a 7 moves only one of them.
  let thief = robberAt(view);
  for (const e of events) {
    const blank = {
      id: e.version,
      dice: null,
      lit: [],
      steal: null,
      bought: null,
      played: null,
      award: null,
      flights: [],
    };
    switch (e.type) {
      case 'DICE_ROLLED':
        show = {
          ...blank,
          kind: 'roll',
          seat: e.seat,
          dice: e.dice,
          lit: Object.entries(view.board.hexes)
            .filter(([hex, cell]) => cell.token === e.total && hex !== view.robberHex)
            .map(([hex]) => hex)
            .sort(),
        };
        break;
      case 'RESOURCES_PRODUCED':
        if (show?.kind === 'roll')
          show = { ...show, flights: flightsFrom(view, show.lit, e.gains) };
        break;
      case 'SETUP_PLACED':
        placedAt = e.piece === 'settlement' ? e.at : null;
        break;
      case 'STARTING_RESOURCES': {
        const near = placedAt === null ? [] : vertexHexIds(placedAt);
        const lit = near.filter((h) => {
          const cell = view.board.hexes[h];
          return cell !== undefined && CARD_OF[cell.terrain] !== null;
        });
        const flights = flightsFrom(view, lit, { [e.seat]: e.gained });
        show = { ...blank, kind: 'start', seat: e.seat, lit, flights };
        break;
      }
      case 'GOLD_CHOSEN': {
        const lit = goldOf(view, e.seat);
        if (lit.length === 0) break;
        const flights = (Object.keys(e.cards) as Resource[])
          .flatMap((resource) =>
            Array.from({ length: e.cards[resource] ?? 0 }, () => ({ seat: e.seat, resource })),
          )
          .map((card, i) => ({ ...card, hex: lit[i % lit.length] ?? null }));
        show = { ...blank, kind: 'start', seat: e.seat, lit, flights };
        break;
      }
      case 'DEV_CARD_BOUGHT':
        if (e.seat !== view.forSeat || e.card === undefined) break;
        show = {
          ...blank,
          kind: 'bought',
          seat: e.seat,
          bought: e.card,
          flights: [{ hex: null, seat: e.seat, resource: null }],
        };
        break;
      case 'DEV_CARD_PLAYED': {
        const { seat, card, take = null, resource = null, taken = {} } = e;
        // Whoever plays a Knight or Road Building goes straight on to the board; a picture would be in the way.
        if (take === null && resource === null && seat === view.forSeat) break;
        const flights: Flight[] = [
          ...(take ?? []).map((r) => ({ hex: null, seat, resource: r })),
          ...view.seatOrder.flatMap((from) =>
            Array.from({ length: taken[from] ?? 0 }, () => ({ hex: null, from, seat, resource })),
          ),
        ];
        show = {
          ...blank,
          kind: 'card',
          seat,
          played: { seat, card, take, resource, taken },
          flights,
        };
        break;
      }
      case 'ROBBER_MOVED':
      case 'PIRATE_MOVED':
        // Null: it has sailed off the board.
        thief = e.hex;
        show = { ...blank, kind: 'robber', seat: e.seat, lit: thief === null ? [] : [thief] };
        break;
      case 'STOLEN': {
        const card = e.card ?? null;
        show = {
          ...blank,
          kind: 'robber',
          seat: e.to,
          lit: thief === null ? [] : [thief],
          steal: { from: e.from, to: e.to, card },
          flights: [{ hex: null, seat: e.to, resource: card }],
        };
        break;
      }
      case 'AWARD_CHANGED':
        // It comes last, so it takes the place of the played Knight that won it. At the end the winner is the news.
        if (e.to === null || view.winner !== null) break;
        show = {
          ...blank,
          kind: 'award',
          seat: e.to,
          award: { award: e.award, from: e.from, to: e.to, size: e.size },
        };
        break;
      default:
        break;
    }
  }
  return show;
}

/** Where the show is at a moment. */
export interface Moment {
  at: number;
  /** The dice have settled, or the new house stands: what follows may be shown. */
  revealed: boolean;
  /** Cards are in the air. */
  flying: boolean;
  /** How many of the cards have arrived. */
  landed: number;
}

/** How long the dice tumble, and when their result counts, in ms. show.css uses the same tumble time. */
export const TUMBLE_MS = 620;
export const REVEAL_MS = 1200;
/** A 7 stays longer: the board lights up before anybody has to discard, so that nobody misses it. */
export const SEVEN_REVEAL_MS = 2300;
/** The dice go up to the ribbon while the tiles light up. */
const LEAVE_MS = 260;
export const FLIGHT_MS = 520;
/** How long a stolen, bought or played card is shown in the middle. */
const CARD_HOLD_MS = 1300;
const AFTER_MS = 1100;
/** How long an award is on the screen. */
const AWARD_MS = 2600;

/** A new house lands first (board3d/drop.ts, show.css); then its tiles light up. */
const LANDING_MS = 560;

/** When what follows from the show may be seen. */
export function revealAt(show: Show): number {
  if (show.kind === 'roll') return isSeven(show.dice) ? SEVEN_REVEAL_MS : REVEAL_MS;
  return show.kind === 'start' ? LANDING_MS : 0;
}

/** Time between two cards taking off: many cards go faster, so a big roll does not take longer. */
export function flightGap(count: number): number {
  return count < 2 ? 0 : Math.min(110, 700 / (count - 1));
}

/** The moments of a show in order, and when it is over. `calm` is for people who asked for less motion. */
export function timeline(show: Show, calm: boolean): { moments: Moment[]; end: number } {
  const all = show.flights.length;
  const reveal = revealAt(show);
  if (show.kind === 'award')
    return {
      moments: [{ at: 0, revealed: true, flying: false, landed: 0 }],
      end: AWARD_MS,
    };
  const moments: Moment[] = [{ at: 0, revealed: reveal === 0, flying: false, landed: 0 }];
  if (calm) {
    moments.push({ at: reveal, revealed: true, flying: false, landed: all });
    return { moments, end: reveal + 2 * AFTER_MS };
  }
  if (reveal > 0) moments.push({ at: reveal, revealed: true, flying: false, landed: 0 });
  const takeOff =
    reveal + ((show.steal ?? show.played ?? show.bought) === null ? LEAVE_MS : CARD_HOLD_MS);
  moments.push({ at: takeOff, revealed: true, flying: true, landed: 0 });
  for (let i = 0; i < all; i += 1) {
    const at = takeOff + i * flightGap(all) + FLIGHT_MS;
    moments.push({ at, revealed: true, flying: true, landed: i + 1 });
  }
  return { moments, end: (moments.at(-1)?.at ?? takeOff) + AFTER_MS };
}

/** Cards of this seat that are still in the air: already in the hand, but not yet shown there. */
export function inTheAir(
  show: Show | null,
  landed: number,
  seat: GameView['forSeat'],
): Partial<Record<Resource, number>> {
  const out: Partial<Record<Resource, number>> = {};
  for (const f of show?.flights.slice(landed) ?? [])
    if (f.seat === seat && f.resource !== null) out[f.resource] = (out[f.resource] ?? 0) + 1;
  return out;
}

type PerSeat = Partial<Record<SeatId, number>>;
function perSeat(flights: readonly Flight[]): PerSeat {
  const out: PerSeat = {};
  for (const f of flights) out[f.seat] = (out[f.seat] ?? 0) + 1;
  return out;
}

/** How many cards have arrived at each seat so far. */
export const arrived = (show: Show | null, landed: number): PerSeat =>
  perSeat(show?.flights.slice(0, landed) ?? []);

/** How many are still on their way to each seat: a roll must not show in anybody's count before they land. */
export const underway = (show: Show | null, landed: number): PerSeat =>
  perSeat(show?.flights.slice(landed) ?? []);

const isSeven = (dice: readonly [number, number] | null) =>
  dice !== null && dice[0] + dice[1] === 7;

const isMove = (e: GameEvent | undefined) =>
  e?.type === 'ROBBER_MOVED' || e?.type === 'PIRATE_MOVED';

/** A 7 has been rolled and its robber has not moved yet. A Knight moves the robber too, but is no reason for alarm. */
export function sevenPending(events: readonly GameEvent[]): boolean {
  for (let i = events.length - 1; i >= 0; i -= 1) {
    const e = events[i];
    if (e?.type === 'DICE_ROLLED') return isSeven(e.dice);
    if (isMove(e) || e?.type === 'TURN_ENDED') return false;
  }
  return false;
}

/** What happened without a show of its own; the last two of these are worth a short message. */
const WORTH_TELLING: ReadonlySet<GameEvent['type']> = new Set<GameEvent['type']>([
  'BUILT',
  'DEV_CARD_BOUGHT',
  'BANK_TRADED',
  'TRADE_RESPONDED',
  'TRADE_COMPLETED',
  'TRADE_CANCELLED',
  'AWARD_CHANGED',
  'PRODUCTION_SHORTAGE',
  'ROBBER_MOVED',
]);

export function newsFrom(events: readonly GameEvent[], view: GameView): GameEvent[] {
  const me = view.forSeat;
  const stolen = events.some((e) => e.type === 'STOLEN');
  const ended = events.find((e) => e.type === 'TURN_ENDED');
  // Only the player whose turn it is makes offers.
  const proposer = ended?.type === 'TURN_ENDED' ? ended.seat : view.turn.activeSeat;
  return (
    events
      .filter((e) => {
        if (e.type === 'ROBBER_MOVED' && stolen) return false; // the stolen card says it
        if (!WORTH_TELLING.has(e.type)) return false;
        if (e.type === 'AWARD_CHANGED') return e.to === null; // otherwise the banner says it
        if (e.type === 'TRADE_RESPONDED') return me === proposer && e.seat !== me;
        if (e.type === 'TRADE_CANCELLED')
          return e.reason === 'unaffordable' || (e.reason !== 'replaced' && me !== proposer);
        if (e.type === 'BANK_TRADED') return true;
        return !('seat' in e) || e.seat !== me;
      })
      // Several lots at once (D-112) say "Traded with the bank" once.
      .filter(
        (e, i, told) =>
          e.type !== 'BANK_TRADED' ||
          e.seat !== me ||
          !told.slice(i + 1).some((x) => x.type === 'BANK_TRADED' && x.seat === me),
      )
      .slice(-2)
  );
}
