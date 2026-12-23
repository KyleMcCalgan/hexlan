import type { GameEvent, GameHints, GameView, Resource, SeatId, TradeOffer } from '@/engine';
import { t } from '@/i18n';
import { RESOURCE_LIST, bundleText, eventText, resourceName, seatName } from './format';

// What the trade screens work out for themselves, without React, so it can be tested. The host checks every trade
// again; this only keeps the player from asking for something it would refuse.

type Bundle = Partial<Record<Resource, number>>;

/**
 * An offer being put together: one number per resource, below zero for cards to give and above zero for cards to
 * get. That way a resource can never stand on both sides, which the rules forbid.
 */
export type Draft = Readonly<Record<Resource, number>>;
export type Side = 'give' | 'get';

export const NO_DRAFT: Draft = { brick: 0, lumber: 0, wool: 0, grain: 0, ore: 0 };

const bundleOf = (count: (r: Resource) => number): Bundle =>
  Object.fromEntries(RESOURCE_LIST.filter((r) => count(r) > 0).map((r) => [r, count(r)]));

export const givenIn = (draft: Draft): Bundle => bundleOf((r) => -draft[r]);
export const wantedIn = (draft: Draft): Bundle => bundleOf((r) => draft[r]);

export function draftOf(give: Bundle, want: Bundle): Draft {
  const draft = { ...NO_DRAFT };
  for (const r of RESOURCE_LIST) draft[r] = (want[r] ?? 0) - (give[r] ?? 0);
  return draft;
}

/** Why no card of this resource can be added to a side, or null. `max` is all cards of one kind in the game. */
export function cannotAdd(
  draft: Draft,
  side: Side,
  r: Resource,
  hand: Draft,
  max: number,
): string | null {
  const n = draft[r];
  if (side === 'give' ? n > 0 : n < 0) return t('trade.bothSides', { resource: resourceName(r) });
  if (side === 'give' && -n >= hand[r])
    return hand[r] === 0 ? t('trade.haveNone', { resource: resourceName(r) }) : t('pick.noMore');
  return side === 'get' && n >= max ? t('trade.noneLeft', { resource: resourceName(r) }) : null;
}

export const addOne = (draft: Draft, side: Side, r: Resource): Draft => ({
  ...draft,
  [r]: draft[r] + (side === 'give' ? -1 : 1),
});
export const putBack = (draft: Draft, r: Resource): Draft => ({
  ...draft,
  [r]: draft[r] - Math.sign(draft[r]),
});

/** The side a resource starts on when a trade is begun by tapping it: cards you hold are given, others wanted. */
export const startSide = (hand: Draft, r: Resource): Side => (hand[r] > 0 ? 'give' : 'get');

/** Everything a player has chosen while putting a trade together. The game screen keeps it, so turning the phone does not. */
export interface TradeForm {
  tab: 'players' | 'bank';
  draft: Draft;
  /** The players the offer does not go to. */
  left: readonly SeatId[];
  /** For the bank: the kind that is given and the kind that is taken. */
  give: Resource | null;
  take: Resource | null;
  /** Why the last tap did nothing. */
  refused: string | null;
}

/** A new trade. It may start with the resource that was tapped, or go to one player only. */
export function newTrade(view: GameView, start: Resource | null, only: SeatId | null): TradeForm {
  const side = start === null || view.me === undefined ? null : startSide(view.me.hand, start);
  return {
    tab: view.config.tradeMode === 'bankOnly' ? 'bank' : 'players',
    draft: start === null || side === null ? NO_DRAFT : addOne(NO_DRAFT, side, start),
    left: only === null ? [] : view.seatOrder.filter((s) => s !== only),
    give: side === 'give' ? start : null,
    take: side === 'get' ? start : null,
    refused: null,
  };
}

/** A kind chosen for the bank. The same kind on both sides is no trade: the newer choice wins. */
export function pickFor(
  form: TradeForm,
  side: Side,
  r: Resource,
): Pick<TradeForm, 'give' | 'take'> {
  return side === 'give'
    ? { give: r, take: form.take === r ? null : form.take }
    : { take: r, give: form.give === r ? null : form.give };
}

/** Why this offer cannot be sent yet, or null. */
export function offerProblem(draft: Draft, hand: Draft, to: readonly SeatId[]): string | null {
  if (Object.keys(givenIn(draft)).length === 0) return t('trade.need.give');
  if (Object.keys(wantedIn(draft)).length === 0) return t('trade.need.get');
  if (to.length === 0) return t('trade.need.to');
  return RESOURCE_LIST.some((r) => -draft[r] > hand[r]) ? t('act.need.cards') : null;
}

/** Why this trade with the bank is not possible, or null. */
export function bankProblem(
  give: Resource | null,
  take: Resource | null,
  rates: Draft,
  hand: Draft,
  bank: Draft,
): string | null {
  if (give === null) return t('trade.need.give');
  if (hand[give] < rates[give])
    return t('trade.need.more', {
      cards: bundleText({ [give]: rates[give] }),
      have: hand[give],
    });
  if (take === null) return t('trade.need.get');
  return bank[take] < 1 ? t('trade.bankEmpty', { resource: resourceName(take) }) : null;
}

/** A card added to a side of the offer, or why it was not. */
export function added(
  draft: Draft,
  side: Side,
  r: Resource,
  hand: Draft,
  max: number,
): Partial<TradeForm> {
  const why = cannotAdd(draft, side, r, hand, max);
  return why === null ? { refused: null, draft: addOne(draft, side, r) } : { refused: why };
}

/** A tap on a player: the offer goes to them, or no longer does. */
export const toggled = (left: readonly SeatId[], seat: SeatId): Partial<TradeForm> => ({
  refused: null,
  left: left.includes(seat) ? left.filter((s) => s !== seat) : [...left, seat],
});

/** The form as the offer that is out was made, so it can be changed and sent again. */
export const reopened = (
  offer: TradeOffer,
  others: readonly SeatId[],
): Pick<TradeForm, 'draft' | 'left'> => ({
  draft: draftOf(offer.give, offer.want),
  left: others.filter((s) => !offer.to.includes(s)),
});

/**
 * Where a trade stands, the same for both ways of holding the phone. Null for somebody who cannot trade.
 * `message` always says something: what is still missing, why the last tap did nothing, or that all is ready.
 */
export function tradeState(
  view: GameView,
  hints: GameHints,
  form: TradeForm,
  error: string | null,
) {
  const me = hints.seat;
  const hand = view.me?.hand;
  if (me === null || hand === undefined) return null;
  const { tab, draft, left, give, take, refused } = form;
  const others = view.seatOrder.filter((s) => s !== me);
  const to = others.filter((s) => !left.includes(s));
  const mine = view.pendingTrade?.from === me ? view.pendingTrade : null;
  const answers = mine === null ? [] : mine.to.map((s) => mine.responses[s]);
  const nobody = answers.length > 0 && answers.every((a) => a === 'decline');
  const problem =
    tab === 'bank'
      ? bankProblem(give, take, hints.bankRates, hand, view.bankCounts)
      : mine === null
        ? offerProblem(draft, hand, to)
        : null;
  const message =
    error ??
    refused ??
    problem ??
    (tab === 'bank' || mine === null
      ? t('trade.ready')
      : t(nobody ? 'trade.nobody' : 'trade.waiting'));
  return { hand, others, to, mine, nobody, problem, message };
}

/** The cards of an offer this hand cannot pay: "1 ore". Null when it can. */
export function lacking(hand: Draft, want: Bundle): string | null {
  const short = bundleOf((r) => (hand[r] < (want[r] ?? 0) ? (want[r] ?? 0) : 0));
  return Object.keys(short).length === 0 ? null : bundleText(short);
}

/** True for a trade this player has just made. */
export function isMyTrade(e: GameEvent, view: GameView): boolean {
  if (e.type === 'BANK_TRADED') return e.seat === view.forSeat;
  return e.type === 'TRADE_COMPLETED' && (e.from === view.forSeat || e.with === view.forSeat);
}

/** The short message for something that happened: shorter than the log where the player was part of it. */
export function newsText(e: GameEvent, view: GameView): string | null {
  if (isMyTrade(e, view)) {
    if (e.type !== 'TRADE_COMPLETED') return t('trade.doneBank');
    const partner = e.from === view.forSeat ? e.with : e.from;
    return t('trade.done', { name: seatName(view, partner) });
  }
  if (e.type === 'TRADE_CANCELLED' && e.reason === 'unaffordable') return t('trade.gone');
  return eventText(e, view);
}
