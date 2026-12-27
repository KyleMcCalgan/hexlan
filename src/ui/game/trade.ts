import type {
  Action,
  GameEvent,
  GameHints,
  GameView,
  Resource,
  SeatId,
  TradeOffer,
} from '@/engine';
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

/** Kinds in the order they were chosen, one kind as often as it was chosen. */
export type Lots = readonly Resource[];
export type BankChoice = Pick<TradeForm, 'bankGive' | 'bankTake'>;

/** Everything a player has chosen while putting a trade together. The game screen keeps it, so turning the phone does not. */
export interface TradeForm {
  tab: 'players' | 'bank';
  draft: Draft;
  /** The players the offer does not go to. */
  left: readonly SeatId[];
  /** For the bank (D-112): one entry per lot that is given at its kind's rate, and one per card that is taken. */
  bankGive: Lots;
  bankTake: Lots;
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
    bankGive: start !== null && side === 'give' ? [start] : [],
    bankTake: start !== null && side === 'get' ? [start] : [],
    refused: null,
  };
}

/** Why this offer cannot be sent yet, or null. */
export function offerProblem(draft: Draft, hand: Draft, to: readonly SeatId[]): string | null {
  if (Object.keys(givenIn(draft)).length === 0) return t('trade.need.give');
  if (Object.keys(wantedIn(draft)).length === 0) return t('trade.need.get');
  if (to.length === 0) return t('trade.need.to');
  return RESOURCE_LIST.some((r) => -draft[r] > hand[r]) ? t('act.need.cards') : null;
}

export const countOf = (lots: Lots, r: Resource): number => lots.filter((x) => x === r).length;
const newest = (lots: Lots, n: number): Lots => lots.slice(Math.max(0, lots.length - n));
const dropNewest = (lots: Lots, r: Resource): Lots => {
  const at = lots.lastIndexOf(r);
  return lots.filter((_, i) => i !== at);
};

/** The cards these lots cost. */
export const bankCost = (give: Lots, rates: Draft): Bundle =>
  bundleOf((r) => countOf(give, r) * rates[r]);

/**
 * A tap for the bank: one more lot to give, or one more card to get. There are as many cards to get as lots, and at
 * least one; when that is full the newest choice takes the place of the oldest. A kind stands on one side only.
 */
export function bankAdd(
  { bankGive, bankTake }: BankChoice,
  side: Side,
  r: Resource,
  rates: Draft,
  hand: Draft,
  bank: Draft,
): Partial<TradeForm> {
  if (side === 'give') {
    // A lot the hand cannot pay (from a tapped token, or cards gone since) gives way to a new choice.
    const lots = bankGive.filter((x) => countOf(bankGive, x) * rates[x] <= hand[x]);
    const need = (countOf(lots, r) + 1) * rates[r];
    if (need > hand[r])
      return {
        refused: t('trade.need.more', { cards: bundleText({ [r]: need }), have: hand[r] }),
      };
    const takes = bankTake.filter((x) => x !== r);
    return { refused: null, bankGive: [...lots, r], bankTake: newest(takes, lots.length + 1) };
  }
  const lots = bankGive.filter((x) => x !== r);
  const kept = newest(bankTake, Math.max(1, lots.length) - 1);
  if (countOf(kept, r) >= bank[r])
    return { refused: t('trade.bankEmpty', { resource: resourceName(r) }) };
  return { refused: null, bankGive: lots, bankTake: [...kept, r] };
}

/** One lot or card of a kind taken back. Cards to get beyond the number of lots go too, but one may stay. */
export function bankBack({ bankGive, bankTake }: BankChoice, r: Resource): Partial<TradeForm> {
  if (!bankGive.includes(r)) return { refused: null, bankTake: dropNewest(bankTake, r) };
  const lots = dropNewest(bankGive, r);
  return { refused: null, bankGive: lots, bankTake: newest(bankTake, Math.max(1, lots.length)) };
}

/** Why these trades with the bank are not possible, or null. */
export function bankProblem(
  { bankGive, bankTake }: BankChoice,
  rates: Draft,
  hand: Draft,
  bank: Draft,
): string | null {
  if (bankGive.length === 0) return t('trade.need.give');
  const cost = bankCost(bankGive, rates);
  const short = RESOURCE_LIST.find((r) => (cost[r] ?? 0) > hand[r]);
  if (short !== undefined)
    return t('trade.need.more', {
      cards: bundleText({ [short]: cost[short] }),
      have: hand[short],
    });
  if (bankTake.length === 0) return t('trade.need.get');
  const missing = bankGive.length - bankTake.length;
  if (missing > 0)
    return missing === 1 ? t('trade.need.oneMore') : t('trade.need.moreCards', { n: missing });
  const empty = RESOURCE_LIST.find((r) => countOf(bankTake, r) > bank[r]);
  return empty === undefined ? null : t('trade.bankEmpty', { resource: resourceName(empty) });
}

/** What the confirm button says. */
export function bankLabel({ bankGive, bankTake }: BankChoice, rates: Draft): string {
  if (bankGive.length === 0 || bankTake.length === 0) return t('trade.title');
  return t('trade.bankDo', {
    give: bundleText(bankCost(bankGive, rates)),
    take: bundleText(bundleOf((r) => countOf(bankTake, r))),
  });
}

/** The trades as the engine knows them, one per lot: the first lot buys the first card, and so on. */
export const bankActions = ({ bankGive, bankTake }: BankChoice, rates: Draft): Action[] =>
  bankGive.flatMap((give, i): Action[] => {
    const take = bankTake[i];
    return take === undefined ? [] : [{ type: 'BANK_TRADE', give, giveCount: rates[give], take }];
  });

/**
 * One action after the other, the next only when the last was accepted. `sent` hears how many have gone through.
 * True when all of them did.
 */
export async function inTurn(
  actions: readonly Action[],
  send: (action: Action) => Promise<boolean>,
  sent: (count: number) => void,
): Promise<boolean> {
  for (const [i, action] of actions.entries()) {
    if (!(await send(action))) return false;
    sent(i + 1);
  }
  return true;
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
  const { tab, draft, left, refused } = form;
  const others = view.seatOrder.filter((s) => s !== me);
  const to = others.filter((s) => !left.includes(s));
  const mine = view.pendingTrade?.from === me ? view.pendingTrade : null;
  const answers = mine === null ? [] : mine.to.map((s) => mine.responses[s]);
  const nobody = answers.length > 0 && answers.every((a) => a === 'decline');
  const problem =
    tab === 'bank'
      ? bankProblem(form, hints.bankRates, hand, view.bankCounts)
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
