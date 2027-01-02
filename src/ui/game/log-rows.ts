import type { DevCardType, GameEvent, GameView, Resource, SeatId } from '@/engine';
import { t } from '@/i18n';
import type { ArtName } from '../art';
import { RESOURCE_LIST, bundleText, eventText, seatName } from './format';
import { CARD_OF } from './show';

// The game log as pictures: which events get a row, what each row shows and how the rows group into
// turns. Without React, so it can be tested; EventLog only draws it. A row never shows more than its
// event says: a card that is hidden from this player is a face-down card.

/** `gain` and `loss` put a plus or a minus before the number. */
type Way = 'gain' | 'loss';

export type LogPart =
  | { kind: 'seat'; seat: SeatId }
  | { kind: 'dice'; dice: readonly [number, number]; total: number }
  | { kind: 'cards'; resource: Resource; count: number; way?: Way }
  | { kind: 'hidden'; count: number; way?: Way }
  | { kind: 'art'; art: ArtName }
  | { kind: 'devcard'; card: DevCardType }
  | { kind: 'token'; token: number }
  | { kind: 'word'; text: string }
  /** Pictures that stay together when the row wraps. */
  | { kind: 'group'; parts: LogPart[] };

export interface LogRow {
  key: string;
  /** Who did it, at the start of the row. Null when the row is about nobody, or names both itself. */
  lead: SeatId | null;
  parts: LogPart[];
  /** The whole sentence, for screen readers. */
  text: string;
  /** Matters less, so it stands back. */
  muted: boolean;
}

export interface LogGroup {
  key: string;
  /** A turn; what came before the first one; or the rest of a turn whose start is no longer kept. */
  kind: 'turn' | 'start' | 'earlier';
  seat: SeatId | null;
  turn: number | null;
  /** The sentence of the turn's start. */
  text: string;
  /** Newest first. */
  rows: LogRow[];
}

const word = (text: string): LogPart => ({ kind: 'word', text });
const art = (name: ArtName): LogPart => ({ kind: 'art', art: name });
const seatPart = (seat: SeatId): LogPart => ({ kind: 'seat', seat });
const together = (...parts: LogPart[]): LogPart => ({ kind: 'group', parts });

function bundleParts(bundle: Partial<Record<Resource, number>>, way?: Way): LogPart[] {
  return RESOURCE_LIST.flatMap((resource): LogPart[] => {
    const count = bundle[resource] ?? 0;
    if (count === 0) return [];
    return [{ kind: 'cards', resource, count, ...(way === undefined ? {} : { way }) }];
  });
}

/** The bundle as one group, or the word for nothing. */
function bundleGroup(bundle: Partial<Record<Resource, number>>, way?: Way): LogPart {
  const parts = bundleParts(bundle, way);
  return parts.length === 0 ? word(t('trade.nothing')) : together(...parts);
}

/** Where the robber went: what the tile gives and its number, both there for everybody to see. */
function tileParts(view: GameView, hex: string): LogPart[] {
  const cell = view.board.hexes[hex];
  return cell === undefined ? [] : [landGroup(cell)];
}

/** What a tile gives, and its number. */
function landGroup({
  terrain,
  token,
}: Pick<GameView['board']['hexes'][string], 'terrain' | 'token'>): LogPart {
  const resource = CARD_OF[terrain];
  const what =
    resource === null ? word(t(terrain === 'unknown' ? 'log.fog' : 'log.desert')) : art(resource);
  return token === null ? together(what) : together(what, { kind: 'token', token });
}

const tokensText = (n: number) => `${String(n)} ${t(n === 1 ? 'log.token' : 'log.tokens')}`;

type Draft = Pick<LogRow, 'lead' | 'parts'> & { muted?: boolean; text?: string };

/** The rows of one event; none for events that only repeat a heading or say nothing new. */
function drafts(e: GameEvent, view: GameView): Draft[] {
  const row = (lead: SeatId | null, ...parts: LogPart[]): Draft[] => [{ lead, parts }];
  const quiet = (lead: SeatId | null, ...parts: LogPart[]): Draft[] => [
    { lead, parts, muted: true },
  ];
  switch (e.type) {
    case 'GAME_STARTED':
      return quiet(null, art('dice'), word(t('log.began')));
    case 'SETUP_PLACED':
      return row(e.seat, art(e.piece));
    case 'TILES_FOUND':
      return row(e.seat, word(t('log.found')), ...e.tiles.map(landGroup));
    case 'STARTING_RESOURCES':
      return row(e.seat, bundleGroup(e.gained, 'gain'));
    // Both are said by a heading: the group's own, and the next one.
    case 'TURN_STARTED':
    case 'TURN_ENDED':
      return [];
    case 'DICE_ROLLED':
      return row(e.seat, { kind: 'dice', dice: e.dice, total: e.total });
    case 'RESOURCES_PRODUCED':
      return view.seatOrder.flatMap((seat): Draft[] => {
        const gained = e.gains[seat];
        if (gained === undefined || bundleParts(gained).length === 0) return [];
        const text = t('event.PRODUCED_ONE', {
          name: seatName(view, seat),
          cards: bundleText(gained),
        });
        return [{ lead: seat, parts: [bundleGroup(gained, 'gain')], text }];
      });
    case 'PRODUCTION_SHORTAGE':
      return quiet(null, art(e.resource), word(t('log.shortage')));
    case 'DISCARD_REQUIRED':
      return row(
        null,
        art('robber'),
        word(t('log.mustDiscard')),
        ...view.seatOrder.flatMap((seat): LogPart[] => {
          const count = e.owed[seat] ?? 0;
          return count === 0 ? [] : [together(seatPart(seat), { kind: 'hidden', count })];
        }),
      );
    case 'DISCARDED':
      return row(
        e.seat,
        word(t('log.discarded')),
        e.cards === undefined
          ? { kind: 'hidden', count: e.count, way: 'loss' }
          : bundleGroup(e.cards, 'loss'),
      );
    case 'ROBBER_MOVED':
      return row(e.seat, art('robber'), art('arrow'), ...tileParts(view, e.hex));
    case 'STOLEN':
      // The victim first, the thief last: the card goes the way the arrow points.
      return row(
        null,
        art('hand'),
        // One card, so no number; face down for those who did not see it.
        art(e.card ?? 'cardBack'),
        together(seatPart(e.from), art('arrow'), seatPart(e.to)),
      );
    case 'BUILT':
      return row(e.seat, art(e.piece), ...(e.free === true ? [word(t('log.free'))] : []));
    case 'DEV_CARD_BOUGHT':
      return row(
        e.seat,
        word(t('log.bought')),
        e.card === undefined ? art('cardBack') : { kind: 'devcard', card: e.card },
      );
    case 'DEV_CARD_PLAYED': {
      const card: LogPart = { kind: 'devcard', card: e.card };
      if (e.card === 'year_of_plenty' && e.take !== undefined) {
        const took: Partial<Record<Resource, number>> = {};
        for (const r of e.take) took[r] = (took[r] ?? 0) + 1;
        return row(e.seat, card, bundleGroup(took, 'gain'));
      }
      if (e.card === 'monopoly' && e.resource !== undefined) {
        const resource = e.resource;
        const taken = view.seatOrder.flatMap((seat) => {
          const count = e.taken?.[seat] ?? 0;
          return count === 0 ? [] : [{ seat, count }];
        });
        const total = taken.reduce((n, from) => n + from.count, 0);
        return row(
          e.seat,
          card,
          { kind: 'cards', resource, count: total, way: 'gain' },
          ...taken.map((from) =>
            together(seatPart(from.seat), {
              kind: 'cards',
              resource,
              count: from.count,
              way: 'loss',
            }),
          ),
        );
      }
      return row(e.seat, card);
    }
    case 'TRADE_PROPOSED':
      return quiet(
        e.from,
        word(t('log.offers')),
        bundleGroup(e.give),
        art('trade'),
        bundleGroup(e.want),
      );
    case 'TRADE_RESPONDED':
      return quiet(
        e.seat,
        art(e.accept ? 'check' : 'cross'),
        word(t(e.accept ? 'log.accepts' : 'log.declines')),
      );
    case 'TRADE_COMPLETED':
      return row(e.from, bundleGroup(e.give), art('trade'), bundleGroup(e.want), seatPart(e.with));
    case 'TRADE_CANCELLED':
      return quiet(null, art('cross'), word(t('log.withdrawn')));
    case 'BANK_TRADED':
      return row(
        e.seat,
        word(t('log.bank')),
        { kind: 'cards', resource: e.give, count: e.giveCount },
        art('trade'),
        { kind: 'cards', resource: e.take, count: 1 },
      );
    case 'AWARD_CHANGED': {
      const award = word(
        t(e.award === 'longestRoad' ? 'players.longestRoad' : 'players.largestArmy'),
      );
      return e.to === null
        ? quiet(null, art('laurel'), award, word(t('log.nobody')))
        : row(e.to, art('laurel'), award, word(String(e.size)));
    }
    case 'SHIP_MOVED':
      return row(e.seat, art('ship'), word(t('log.moved')));
    case 'PIRATE_MOVED':
      return row(e.seat, art('pirate'), word(t(e.hex === null ? 'log.offMap' : 'log.moved')));
    case 'GOLD_FOUND':
      return [];
    case 'GOLD_CHOSEN':
      return row(e.seat, art('gold'), bundleGroup(e.cards, 'gain'));
    case 'BONUS_POINTS':
      return row(e.seat, word(t('log.newIsland')), together(art('star'), word(`+${e.points}`)));
    case 'NEUTRAL_PLACED':
      return quiet(e.seat, seatPart(e.owner), art(e.piece));
    case 'TOKENS_GAINED':
      return row(e.seat, word(`+${tokensText(e.count)}`));
    case 'TOKENS_SPENT':
      return row(e.seat, word(`−${tokensText(e.count)}`));
    case 'CARDS_MOVED':
      return row(
        e.from,
        e.cards === undefined ? { kind: 'hidden', count: e.count } : bundleGroup(e.cards),
        art('arrow'),
        seatPart(e.to),
      );
    case 'ROBBER_SENT_HOME':
      return row(
        e.seat,
        art('robber'),
        art('arrow'),
        ...(e.hex === null ? [word(t('log.offMap'))] : tileParts(view, e.hex)),
      );
    case 'KNIGHT_RETIRED':
      return row(e.seat, word(t('log.gaveUp')), { kind: 'devcard', card: 'knight' });
    case 'GAME_WON': {
      const score = e.scores[e.winner];
      return row(
        e.winner,
        art('trophy'),
        word(t('log.wins')),
        ...(score === undefined ? [] : [together(art('star'), word(String(score)))]),
      );
    }
  }
}

/** The events, oldest first as the session keeps them, as groups of rows, newest first. */
export function logGroups(events: readonly GameEvent[], view: GameView): LogGroup[] {
  const groups: LogGroup[] = [];
  const seen = new Map<string, number>();
  // The first action of a game makes version 1: a list that begins there has lost nothing.
  const first = (events[0]?.version ?? 0) <= 1 ? 'start' : 'earlier';
  let current: LogGroup = {
    key: first,
    kind: first,
    seat: null,
    turn: null,
    text: '',
    rows: [],
  };
  for (const e of events) {
    // One action can cause several events of a kind, so they are counted.
    const id = `${String(e.version)}-${e.type}`;
    const nth = seen.get(id) ?? 0;
    seen.set(id, nth + 1);
    if (e.type === 'TURN_STARTED') {
      if (current.kind === 'turn' || current.rows.length > 0) groups.push(current);
      current = {
        key: `turn-${String(e.turn)}`,
        kind: 'turn',
        seat: e.seat,
        turn: e.turn,
        text: eventText(e, view) ?? '',
        rows: [],
      };
      continue;
    }
    const added = drafts(e, view).map((draft, i) => ({
      key: `${id}-${String(nth)}-${String(i)}`,
      lead: draft.lead,
      parts: draft.parts,
      text: draft.text ?? eventText(e, view) ?? '',
      muted: draft.muted ?? false,
    }));
    // The newest event goes on top; the rows of one event stay in seat order.
    current.rows.unshift(...added);
  }
  if (current.kind === 'turn' || current.rows.length > 0) groups.push(current);
  return groups.reverse();
}
