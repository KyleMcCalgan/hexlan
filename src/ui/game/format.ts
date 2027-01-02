import type { ColourId, GameEvent, GameView, Resource, SeatId } from '@/engine';
import { hasString, t } from '@/i18n';

export const RESOURCE_LIST: Resource[] = ['brick', 'lumber', 'wool', 'grain', 'ore'];

/** The seat number (1 to 4) behind a colour id: it picks both the colour and the shape. */
export function colourIndex(colour: ColourId): 1 | 2 | 3 | 4 {
  return ({ c1: 1, c2: 2, c3: 3, c4: 4 } as const)[colour];
}

/** Which of the two neutral colours this is (the published rules for two): they take the seats nobody has. */
export const neutralNumber = (view: GameView, id: SeatId): 1 | 2 =>
  (['s0', 's1', 's2', 's3'] as const).find((seat) => view.seats[seat] === undefined) === id ? 1 : 2;

export function seatName(view: GameView, id: SeatId): string {
  return view.seats[id]?.name ?? t('seat.neutral', { n: neutralNumber(view, id) });
}

export function resourceName(r: Resource): string {
  return t(`resource.${r}`).toLowerCase();
}

type HarbourKind = GameView['board']['harbours'][number]['kind'];

/** Cards this kind of harbour asks for one, in this game. */
export function harbourRate(view: GameView, kind: HarbourKind): number {
  const { generic, specific } = view.config.portRates;
  return kind === 'generic' ? generic : specific;
}

export function harbourName(view: GameView, kind: HarbourKind): string {
  const rate = harbourRate(view, kind);
  return kind === 'generic'
    ? t('board.harbour.generic', { rate })
    : t('board.harbour.resource', { rate, resource: resourceName(kind) });
}

export function bundleText(bundle: Partial<Record<Resource, number>>): string {
  const parts = RESOURCE_LIST.filter((r) => (bundle[r] ?? 0) > 0).map(
    (r) => `${String(bundle[r])} ${resourceName(r)}`,
  );
  return parts.length === 0 ? t('trade.nothing') : parts.join(', ');
}

export function cardList(cards: readonly Resource[]): string {
  const bundle: Partial<Record<Resource, number>> = {};
  for (const c of cards) bundle[c] = (bundle[c] ?? 0) + 1;
  return bundleText(bundle);
}

export function reasonText(reason: string): string {
  const key = `reason.${reason}`;
  return hasString(key) ? t(key) : reason;
}

type Found = Extract<GameEvent, { type: 'TILES_FOUND' }>;
/** A tile in words, such as "Forest 8". */
const tileText = ({ terrain, token }: Found['tiles'][number]): string =>
  token === null ? t(`terrain.${terrain}`) : `${t(`terrain.${terrain}`)} ${String(token)}`;

/** One sentence for the log, from the events a seat may see. Null for events not worth a line. */
export function eventText(e: GameEvent, view: GameView): string | null {
  const n = (id: SeatId) => seatName(view, id);
  switch (e.type) {
    case 'GAME_STARTED':
      return t('event.GAME_STARTED');
    case 'SETUP_PLACED':
      return t('event.SETUP_PLACED', { name: n(e.seat), piece: t(`piece.${e.piece}`) });
    case 'TILES_FOUND':
      return t('event.TILES_FOUND', {
        name: n(e.seat),
        tiles: e.tiles.map(tileText).join(', '),
      });
    case 'STARTING_RESOURCES':
      return t('event.STARTING_RESOURCES', { name: n(e.seat), cards: bundleText(e.gained) });
    case 'TURN_STARTED':
      return t('event.TURN_STARTED', { name: n(e.seat), turn: e.turn });
    case 'DICE_ROLLED':
      return t('event.DICE_ROLLED', {
        name: n(e.seat),
        total: e.total,
        a: e.dice[0],
        b: e.dice[1],
      });
    case 'RESOURCES_PRODUCED':
      return Object.entries(e.gains)
        .map(([id, bundle]) =>
          t('event.PRODUCED_ONE', { name: n(id as SeatId), cards: bundleText(bundle) }),
        )
        .join(' ');
    case 'PRODUCTION_SHORTAGE':
      return t('event.PRODUCTION_SHORTAGE', { resource: resourceName(e.resource) });
    case 'DISCARD_REQUIRED':
      return t('event.DISCARD_REQUIRED', {
        list: Object.entries(e.owed)
          .map(([id, c]) => `${n(id as SeatId)} ${String(c)}`)
          .join(', '),
      });
    case 'DISCARDED':
      return e.cards === undefined
        ? t('event.DISCARDED', { name: n(e.seat), count: e.count })
        : t('event.DISCARDED_CARDS', { name: n(e.seat), cards: bundleText(e.cards) });
    case 'ROBBER_MOVED':
      return t('event.ROBBER_MOVED', { name: n(e.seat) });
    case 'STOLEN':
      return e.card === undefined
        ? t('event.STOLEN', { from: n(e.from), to: n(e.to) })
        : t('event.STOLEN_CARD', { from: n(e.from), to: n(e.to), card: resourceName(e.card) });
    case 'BUILT':
      return e.free === true
        ? t('event.BUILT_FREE', { name: n(e.seat) })
        : t('event.BUILT', { name: n(e.seat), piece: t(`piece.${e.piece}`) });
    case 'DEV_CARD_BOUGHT':
      return e.card === undefined
        ? t('event.DEV_CARD_BOUGHT', { name: n(e.seat) })
        : t('event.DEV_CARD_BOUGHT_CARD', { card: t(`dev.${e.card}`) });
    case 'DEV_CARD_PLAYED':
      if (e.card === 'year_of_plenty' && e.take !== undefined)
        return t('event.YOP_TAKEN', { name: n(e.seat), cards: cardList(e.take) });
      if (e.card === 'monopoly' && e.resource !== undefined)
        return t('event.MONOPOLY_TAKEN', {
          name: n(e.seat),
          resource: resourceName(e.resource),
          list: Object.entries(e.taken ?? {})
            .map(([id, c]) => `${n(id as SeatId)} ${String(c)}`)
            .join(', '),
        });
      return t('event.DEV_CARD_PLAYED', { name: n(e.seat), card: t(`dev.${e.card}`) });
    case 'TRADE_PROPOSED':
      return t('event.TRADE_PROPOSED', {
        name: n(e.from),
        give: bundleText(e.give),
        want: bundleText(e.want),
      });
    case 'TRADE_RESPONDED':
      return t(e.accept ? 'event.TRADE_RESPONDED_YES' : 'event.TRADE_RESPONDED_NO', {
        name: n(e.seat),
      });
    case 'TRADE_COMPLETED':
      return t('event.TRADE_COMPLETED', {
        from: n(e.from),
        with: n(e.with),
        give: bundleText(e.give),
        want: bundleText(e.want),
      });
    case 'TRADE_CANCELLED':
      return t('event.TRADE_CANCELLED');
    case 'BANK_TRADED':
      return t('event.BANK_TRADED', {
        name: n(e.seat),
        count: e.giveCount,
        give: resourceName(e.give),
        take: resourceName(e.take),
      });
    case 'AWARD_CHANGED': {
      const award = t(e.award === 'longestRoad' ? 'players.longestRoad' : 'players.largestArmy');
      return e.to === null
        ? t('event.AWARD_LOST', { award })
        : t('event.AWARD_CHANGED', { award, name: n(e.to) });
    }
    case 'TURN_ENDED':
      return t('event.TURN_ENDED', { name: n(e.seat) });
    case 'GAME_WON':
      return t('event.GAME_WON', { name: n(e.winner) });
    case 'SHIP_MOVED':
      return t('event.SHIP_MOVED', { name: n(e.seat) });
    case 'PIRATE_MOVED':
      return t('event.PIRATE_MOVED', { name: n(e.seat) });
    case 'GOLD_FOUND':
      return t('event.GOLD_FOUND', {
        list: Object.entries(e.owed)
          .map(([id, c]) => `${n(id as SeatId)} ${String(c)}`)
          .join(', '),
      });
    case 'GOLD_CHOSEN':
      return t('event.GOLD_CHOSEN', { name: n(e.seat), cards: bundleText(e.cards) });
    case 'BONUS_POINTS':
      return t('event.BONUS_POINTS', { name: n(e.seat), points: e.points });
    case 'NEUTRAL_PLACED':
      return t('event.NEUTRAL_PLACED', { name: n(e.seat), piece: t(`piece.${e.piece}`) });
    case 'TOKENS_GAINED':
      return t('event.TOKENS_GAINED', { name: n(e.seat), count: e.count });
    case 'TOKENS_SPENT':
      return t('event.TOKENS_SPENT', { name: n(e.seat), count: e.count });
    case 'CARDS_MOVED':
      return t('event.CARDS_MOVED', {
        from: n(e.from),
        to: n(e.to),
        cards: e.cards === undefined ? t('log.someCards', { count: e.count }) : bundleText(e.cards),
      });
    case 'ROBBER_SENT_HOME':
      return t('event.ROBBER_SENT_HOME', { name: n(e.seat) });
    case 'KNIGHT_RETIRED':
      return t('event.KNIGHT_RETIRED', { name: n(e.seat) });
  }
}
