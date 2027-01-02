import type { Action, GameEvent, GameHints, GameView, SeatId } from '@/engine';
import { COSTS, pirateVictimsAt, shipTargetsIn } from '@/session';
import { edgeEnds, edgeHexIds, vertexHexIds, vertexPoint } from '../game/board-geometry';
import { bundleText, seatName } from '../game/format';
import {
  pirateSpots,
  shipSpots,
  targetsFor,
  terrainLabel,
  type AnyTarget,
  type PlaceMode,
  type Target,
} from '../game/targets';
import { t } from '@/i18n';
import { s } from './text';

// What can be tapped in a game of Seas and what a tap does, without React.

const near = (view: GameView, hexes: readonly string[]) =>
  hexes.map((h) => terrainLabel(view, h)).join(', ');

/** Places for a neutral piece. Where both colours fit, the place is there once and the card asks for the colour. */
function neutralSpots(view: GameView, hints: GameHints): AnyTarget[] {
  const question = hints.questions.find((q) => q.kind === 'neutral');
  if (question?.kind !== 'neutral') return [];
  const { piece } = question;
  const places = hints.neutralPlaces.filter(
    ({ at }, i, all) => all.findIndex((p) => p.at === at) === i,
  );
  return places.map(({ owner, at }): AnyTarget =>
    piece === 'road'
      ? {
          kind: 'edge',
          piece,
          id: at,
          label: s('spot.neutral.road', { places: near(view, edgeHexIds(at)) }),
          ends: edgeEnds(at, 1),
          seat: owner,
        }
      : {
          kind: 'vertex',
          piece,
          id: at,
          label: s('spot.neutral.settlement', { places: near(view, vertexHexIds(at)) }),
          ends: [vertexPoint(at, 1)],
          seat: owner,
        },
  );
}

const isMode = (mode: PlaceMode, ...of: PlaceMode[]) => of.includes(mode);

/**
 * The spots of the board now. A coast where a road and a ship fit is one spot, which shows no piece until the player
 * has said which. Ships that can move are spots too: a tap picks one up, and then its targets are all there is.
 */
export function seasSpots(
  view: GameView,
  hints: GameHints,
  mode: PlaceMode,
  carried: string | null,
  /** Nothing may be tapped: the dice are still moving, or a sheet is open. */
  closed: boolean,
): AnyTarget[] {
  if (closed) return [];
  if (hints.neutralPlaces.length > 0) return neutralSpots(view, hints);
  if (carried !== null)
    return shipSpots(view, shipTargetsIn(view, carried), (places) => s('spot.to', { places }));
  const classic = targetsFor(view, hints, mode);
  if (isMode(mode, 'robber'))
    return [
      ...classic,
      ...pirateSpots(view, hints.pirateHexes, (place) => s('spot.pirate', { place })),
    ];
  if (!isMode(mode, 'road', 'any')) return classic;
  const ships = new Set(hints.shipEdges);
  const roads = new Set(hints.roadEdges);
  return [
    ...classic.map((x): AnyTarget => (isWay(x, ships) ? wayOf(view, x) : x)),
    ...shipSpots(
      view,
      hints.shipEdges.filter((e) => !roads.has(e)),
      (places) => s('spot.ship', { places }),
    ),
    ...(mode === 'any'
      ? shipSpots(view, hints.movableShips, (places) => s('spot.take', { places }), { take: true })
      : []),
  ];
}

const isWay = (x: Target, ships: ReadonlySet<string>) => x.piece === 'road' && ships.has(x.id);
const wayOf = (view: GameView, x: Target): Target => ({
  ...x,
  take: true,
  label: s('spot.way', { places: near(view, edgeHexIds(x.id)) }),
});

/** A ship that is there and can be picked up, and not a place for a new piece. */
export const picksUp = (x: AnyTarget): boolean => x.piece === 'ship' && x.take === true;

/** What the player has to choose before the piece can be placed: road or ship, or one of the neutral colours. */
export function choicesAt(
  hints: GameHints,
  x: AnyTarget,
): readonly ('road' | 'ship')[] | readonly SeatId[] {
  if (x.piece === 'road' && x.take === true) return ['road', 'ship'];
  if (x.seat === undefined) return [];
  const owners = hints.neutralPlaces.filter((p) => p.at === x.id).map((p) => p.owner);
  return owners.length > 1 ? owners : [];
}

/** What is sent for a spot. `choice` is the answer when `choicesAt` had something to ask. */
export function seasAction(
  view: GameView,
  x: AnyTarget,
  carried: string | null,
  choice: 'road' | 'ship' | SeatId | null = null,
): Action {
  const { id } = x;
  const setup = view.turn.phase === 'SETUP';
  if (x.seat !== undefined)
    return {
      type: 'PLACE_NEUTRAL',
      owner: choice === null || choice === 'road' || choice === 'ship' ? x.seat : choice,
      at: id,
    };
  switch (choice === 'ship' ? 'ship' : x.piece) {
    case 'ship':
      if (carried !== null) return { type: 'MOVE_SHIP', from: carried, to: id };
      return setup ? { type: 'SETUP_PLACE_SHIP', edge: id } : { type: 'BUILD_SHIP', edge: id };
    case 'pirate':
      return { type: 'MOVE_PIRATE', hex: id };
    case 'robber':
      return { type: 'MOVE_ROBBER', hex: id };
    case 'road':
      return setup ? { type: 'SETUP_PLACE_ROAD', edge: id } : { type: 'BUILD_ROAD', edge: id };
    case 'settlement':
      return setup
        ? { type: 'SETUP_PLACE_SETTLEMENT', vertex: id }
        : { type: 'BUILD_SETTLEMENT', vertex: id };
    case 'city':
      return { type: 'BUILD_CITY', vertex: id };
  }
}

/** What the tick does, and what the piece costs when it has to be paid for. */
export function questionAt(
  x: AnyTarget,
  carried: string | null,
  paying: boolean,
): { label: string; cost: (typeof COSTS)['ship'] | null } | null {
  if (x.seat !== undefined)
    return {
      label: s(x.piece === 'road' ? 'place.neutral.road' : 'place.neutral.settlement'),
      cost: null,
    };
  if (x.piece === 'pirate') return { label: s('pirate'), cost: null };
  if (x.piece !== 'ship') return null;
  if (carried !== null) return { label: s('move.ship'), cost: null };
  return paying
    ? { label: s('build.ship'), cost: COSTS.ship }
    : { label: s('place.ship'), cost: null };
}

/** What the pirate does on this space of the sea, and who could lose a card. */
export function pirateText(view: GameView, hex: string): { title: string; detail: string } {
  const names = pirateVictimsAt(view, hex).map((id) => seatName(view, id));
  return {
    title: s('pirate.stops'),
    detail:
      names.length === 0 ? t('robber.noVictims') : t('robber.victims', { names: names.join(', ') }),
  };
}

/** Why the player's own ship stays where it is when it is tapped on their turn; null when that needs no word. */
export function whyStays(view: GameView, hints: GameHints, edge: string): string | null {
  const { turn, pirateHex, pieces } = view;
  if (!hints.myTurn || turn.phase !== 'MAIN' || hints.placingFreeRoad) return null;
  if (pieces.ships?.[edge] !== hints.seat || hints.movableShips.includes(edge)) return null;
  if (turn.shipMoved === true) return t('reason.SHIP_ALREADY_MOVED');
  if (turn.shipsBuilt?.includes(edge) === true) return t('reason.SHIP_BUILT_THIS_TURN');
  if (pirateHex != null && edgeHexIds(edge).includes(pirateHex)) return t('reason.PIRATE_NEAR');
  return shipTargetsIn(view, edge).length === 0 ? s('noWay') : t('reason.SHIP_NOT_OPEN');
}

/** The cards a token has just brought, for the sheet that asks for two back. */
export function cardsTaken(events: readonly GameEvent[], view: GameView): string | null {
  const last = events.filter((e) => e.type === 'CARDS_MOVED').at(-1);
  return last?.to === view.forSeat && last.cards !== undefined ? bundleText(last.cards) : null;
}

/** Short messages about what the ordinary game does not know. `fresh` are the events of one action. */
export function seasNews(fresh: readonly GameEvent[], view: GameView): string[] {
  const me = view.forSeat;
  const name = (id: SeatId) => seatName(view, id);
  return fresh.flatMap((e): string[] => {
    switch (e.type) {
      case 'GOLD_CHOSEN':
        return e.seat === me
          ? []
          : [s('news.gold', { name: name(e.seat), cards: bundleText(e.cards) })];
      case 'SHIP_MOVED':
        return e.seat === me ? [] : [s('news.ship', { name: name(e.seat) })];
      case 'PIRATE_MOVED':
        return e.seat === me || fresh.some((x) => x.type === 'STOLEN')
          ? []
          : [s('news.pirate', { name: name(e.seat) })];
      case 'BONUS_POINTS':
        return [
          e.seat === me
            ? s('news.bonusMine', { n: e.points })
            : s('news.bonus', { name: name(e.seat), n: e.points }),
        ];
      case 'CARDS_MOVED':
        if (e.cards === undefined) return [];
        if (e.from === me)
          return [s('news.cards', { name: name(e.to), cards: bundleText(e.cards) })];
        return fresh.some((x) => x.type === 'TOKENS_SPENT')
          ? []
          : [s('news.back', { name: name(e.from), cards: bundleText(e.cards) })];
      case 'ROBBER_SENT_HOME':
        return e.seat === me ? [] : [s('news.home', { name: name(e.seat) })];
      case 'TOKENS_GAINED':
        return e.seat === me
          ? [e.count === 1 ? s('news.token') : s('news.tokens', { n: e.count })]
          : [];
      default:
        return [];
    }
  });
}

export type Tip = 'ship' | 'gold' | 'neutral';

/** The one line for somebody who meets something for the first time; null when there is nothing new. */
export function tipNow(view: GameView, hints: GameHints, spots: readonly AnyTarget[]): Tip | null {
  if (hints.questions.some((q) => q.kind === 'gold')) return 'gold';
  if (hints.neutralPlaces.length > 0) return 'neutral';
  const built = Object.values(view.pieces.ships ?? {}).includes(hints.seat ?? 's0');
  return !built && spots.some((x) => x.piece === 'ship' || (x.piece === 'road' && x.take === true))
    ? 'ship'
    : null;
}

/** Why a token action cannot be done now; undefined when it can. */
export function tokenReasons(view: GameView, hints: GameHints, notNow: string | undefined) {
  const { duel, seat: me } = hints;
  const { tokenUsed, knightRetired, phase, freeRoadsLeft } = view.turn;
  const other = view.seatOrder.find((id) => id !== me);
  const mine = me === null ? undefined : view.seats[me];
  const free = hints.myTurn && (phase === 'PRE_ROLL' || phase === 'MAIN') && freeRoadsLeft === 0;
  const first = free ? undefined : (notNow ?? '');
  const cost = duel?.cost ?? 1;
  const pays =
    first ??
    (tokenUsed === true
      ? s('tokens.once')
      : (mine?.tokens ?? 0) < cost
        ? s('tokens.few', { n: cost })
        : undefined);
  const cards = other === undefined ? 0 : (view.seats[other]?.handCount ?? 0);
  return {
    cost,
    trade:
      pays ??
      (cards === 0 && other !== undefined
        ? s('tokens.empty', { name: seatName(view, other) })
        : undefined),
    robber: pays ?? (duel?.robberHomes.length === 0 ? s('tokens.home') : undefined),
    knight:
      first ??
      (knightRetired === true
        ? s('tokens.once')
        : (mine?.playedKnights ?? 0) === 0
          ? s('tokens.noKnight')
          : undefined),
  };
}
