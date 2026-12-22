import type { GameEvent, GameView, Resource, SeatId } from '@/engine';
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
