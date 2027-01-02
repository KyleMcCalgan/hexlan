import type { Action, DevCardType, GameHints, GameView, Resource } from '@/engine';
import { t } from '@/i18n';
import { RESOURCE_LIST, bundleText, resourceName, seatName } from './format';
import type { Show } from './show';

// What the development card screens work out for themselves, without React, so it can be tested.

/** The cards that are played; a victory point only counts. */
export type PlayedType = Exclude<DevCardType, 'victory_point'>;

/** One tile in the row of cards: equal cards in the same state share it. */
export interface CardGroup {
  type: DevCardType;
  state: 'playable' | 'waiting' | 'new' | 'point' | 'played';
  count: number;
  /** Under the picture: what can be done with it, or why nothing can. */
  note: string;
}

const ORDER: readonly CardGroup['state'][] = ['playable', 'waiting', 'new', 'point', 'played'];

/** Why cards that are otherwise ready cannot be played at this moment. */
function whyWaiting(view: GameView, hints: GameHints, rolling: boolean): string {
  if (!hints.myTurn) return t('dev.wait.turn');
  if (rolling) return t('dev.wait.now');
  if (view.turn.devCardPlayedThisTurn) return t('dev.wait.one');
  return t(view.turn.phase === 'PRE_ROLL' ? 'dev.wait.roll' : 'dev.wait.now');
}

/** The player's cards, playable ones first and used ones last. */
export function cardGroups(view: GameView, hints: GameHints, rolling: boolean): CardGroup[] {
  const groups = new Map<string, CardGroup>();
  for (const { type, played, boughtThisTurn, playable } of view.me?.devCards ?? []) {
    const state = played
      ? 'played'
      : type === 'victory_point'
        ? 'point'
        : boughtThisTurn
          ? 'new'
          : playable && !rolling && hints.playableCards.includes(type)
            ? 'playable'
            : 'waiting';
    const key = `${state}-${type}`;
    const known = groups.get(key);
    if (known !== undefined) known.count += 1;
    else
      groups.set(key, {
        type,
        state,
        count: 1,
        note: state === 'waiting' ? whyWaiting(view, hints, rolling) : t(`dev.state.${state}`),
      });
  }
  return [...groups.values()].sort((a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state));
}

export const groupKey = ({ state, type }: CardGroup) => `${state}-${type}`;

/** The action that plays a card at once; null for the cards that ask for resources first. */
export function playAtOnce(type: PlayedType): Action | null {
  if (type === 'knight') return { type: 'PLAY_KNIGHT' };
  return type === 'road_building' ? { type: 'PLAY_ROAD_BUILDING' } : null;
}

/** The card whose question is open. Another turn or a lost connection takes the question away again. */
export function askedCard(
  asking: CardsForm['asking'],
  hints: GameHints,
  rolling: boolean,
): CardsForm['asking'] {
  return asking !== null && !rolling && hints.playableCards.includes(asking) ? asking : null;
}

/** How many cards Year of Plenty gives: two, or what is left when the bank is as good as empty. */
export function plentyCount(bank: Readonly<Record<Resource, number>>): number {
  return Math.min(
    2,
    RESOURCE_LIST.reduce((n, r) => n + bank[r], 0),
  );
}

/** The two cards the action asks for. With one card left in the bank the host gives just that one. */
export function plentyTake(
  chosen: Readonly<Partial<Record<Resource, number>>>,
): [Resource, Resource] | null {
  const cards = RESOURCE_LIST.flatMap((r) => Array.from({ length: chosen[r] ?? 0 }, () => r));
  const [first, second] = cards;
  return first === undefined ? null : [first, second ?? first];
}

/** What a card does, with the numbers of this moment where they matter. */
export function ruleText(type: DevCardType, view: GameView): string {
  if (type !== 'road_building') return t(`dev.rule.${type}`);
  const mine = view.forSeat === 'public' ? undefined : view.seats[view.forSeat]?.remaining;
  const ships = mine?.ships ?? 0;
  const left = (mine?.roads ?? 2) + ships;
  if (left > 1 && view.config.seas !== undefined) return t('dev.rule.ways');
  if (left === 0) return t('dev.rule.noRoads');
  return t(left === 1 ? 'dev.rule.oneRoad' : 'dev.rule.road_building');
}

/** The line under a card that has just been played. */
export function playedText(played: NonNullable<Show['played']>, view: GameView): string {
  const { seat, card, take, resource, taken } = played;
  const mine = seat === view.forSeat;
  const name = seatName(view, seat);
  if (take !== null) {
    const got: Partial<Record<Resource, number>> = {};
    for (const r of take) got[r] = (got[r] ?? 0) + 1;
    const cards = bundleText(got);
    return mine ? t('dev.told.plentyMine', { cards }) : t('dev.told.plenty', { name, cards });
  }
  if (resource !== null) {
    const amounts = Object.values(taken).filter((n) => n > 0);
    const n = amounts.reduce((a, b) => a + b, 0);
    const what = resourceName(resource);
    if (n === 0)
      return mine
        ? t('dev.told.monopolyNone', { resource: what })
        : t('dev.told.monopolyNoneOther', { name, resource: what });
    if (mine)
      return amounts.length === 1
        ? t('dev.told.monopolyOne', { n, resource: what })
        : t('dev.told.monopolyMany', { n, resource: what, players: amounts.length });
    return t('dev.told.monopoly', { name, n, resource: what });
  }
  return t('dev.told.played', { name, card: t(`dev.${card}`) });
}

/** What a player has chosen among their cards. The game screen keeps it, so turning the phone does not lose it. */
export interface CardsForm {
  /** The kind and state of the card that is read or about to be played. */
  chosen: string | null;
  /** The card that asks for resources before it is played. */
  asking: 'year_of_plenty' | 'monopoly' | null;
  plenty: Readonly<Record<Resource, number>>;
  monopoly: Resource | null;
}

export const NO_CARDS: CardsForm = {
  chosen: null,
  asking: null,
  plenty: { brick: 0, lumber: 0, wool: 0, grain: 0, ore: 0 },
  monopoly: null,
};
