import type { ColourId, GameEvent, GameView, ReplayTable, Resource, SeatId } from '@/engine';
import { t } from '@/i18n';
import { paintOf } from '@/session';
import type { Paints } from '../board/seat-paints';
import { RESOURCE_LIST, eventText, seatName } from '../game/format';

// What the watching screen works out from a replay, without React.

/** How long one move stays at speed 1. */
export const STEP_MS = 1200;
export const SPEEDS = [1, 2, 4] as const;

/** Cards a player got (+) or lost (-) with this step. */
export function handChanges(
  before: ReplayTable | undefined,
  after: ReplayTable,
  seat: SeatId,
): Partial<Record<Resource, number>> {
  const out: Partial<Record<Resource, number>> = {};
  const was = before?.open[seat]?.hand;
  const is = after.open[seat]?.hand;
  if (was === undefined || is === undefined) return out;
  for (const r of RESOURCE_LIST) if (is[r] !== was[r]) out[r] = is[r] - was[r];
  return out;
}

type Cards = NonNullable<ReplayTable['open'][SeatId]>['cards'];

/** The development cards still in hand, by type, in the order they were first bought. */
export function heldCards(cards: Cards): [Cards[number]['type'], number][] {
  const held = new Map<Cards[number]['type'], number>();
  for (const c of cards) if (!c.played) held.set(c.type, (held.get(c.type) ?? 0) + 1);
  return [...held];
}

export function cardsText(cards: Cards): string {
  const held = heldCards(cards);
  return held.length === 0
    ? t('replay.noCards')
    : held.map(([type, n]) => t('replay.devCards', { n, card: t(`dev.${type}`) })).join(', ');
}

/** The start of this turn, or of the one before when already there. */
export function turnBack(starts: readonly number[], position: number): number {
  return starts.filter((s) => s < position).at(-1) ?? 0;
}

/** The start of the next turn, or the end of the game. */
export function turnOn(starts: readonly number[], position: number, end: number): number {
  return starts.find((s) => s > position) ?? end;
}

/** The log's words for one step. Everybody's cards are open here, so nothing is left out and nobody is "you". */
export function stepLines(events: readonly GameEvent[], view: GameView): string[] {
  return events
    .map((e) =>
      e.type === 'DEV_CARD_BOUGHT' && e.card !== undefined
        ? t('replay.bought', { name: seatName(view, e.seat), card: t(`dev.${e.card}`) })
        : eventText(e, view),
    )
    .filter((line): line is string => line !== null && line !== '');
}

export function stepDice(events: readonly GameEvent[]): readonly [number, number] | null {
  return events.find((e) => e.type === 'DICE_ROLLED')?.dice ?? null;
}

/** "Opening" or "Turn 3", and where in the game this is. */
export function stepTitle(table: ReplayTable, position: number, total: number): string {
  const { phase, turnNumber } = table.dyn.turn;
  const turn =
    position === 0 || phase === 'SETUP' ? t('replay.opening') : t('replay.turn', { n: turnNumber });
  return `${turn} · ${t('replay.position', { n: position, total })}`;
}

/** The colours the game was played in, as the list of replays has noted them. */
export function replayPaints(players: readonly { colour: ColourId; paint: string }[]): Paints {
  const of = (colour: ColourId) =>
    paintOf({ colour, paint: players.find((p) => p.colour === colour)?.paint });
  return [of('c1'), of('c2'), of('c3'), of('c4')];
}
