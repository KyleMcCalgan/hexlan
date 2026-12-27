import type { SeatId } from '@/engine';
import type { TurnTimes } from '@/session';
import { st } from './summary-text';

// How long everybody took (D-116), without React. All times are whole milliseconds.

export interface TimeRow {
  seat: SeatId;
  /** From the start of a turn until the dice were rolled. */
  rollMs: number;
  /** From the roll until the turn was handed on. */
  playMs: number;
  /** Both together. The opening is not part of it. */
  totalMs: number;
  turns: number;
  /** Null for a player who never had a turn. */
  averageMs: number | null;
  longest: { ms: number; turn: number } | null;
}

export function timeRows(times: TurnTimes, order: readonly SeatId[]): TimeRow[] {
  return order.flatMap((seat) => {
    const s = times[seat];
    if (s === undefined) return [];
    const totalMs = s.rollMs + s.playMs;
    const averageMs = s.turns === 0 ? null : totalMs / s.turns;
    const { rollMs, playMs, turns, longest } = s;
    return [{ seat, rollMs, playMs, totalMs, turns, averageMs, longest }];
  });
}

const seconds = (ms: number) => Math.round(ms / 1000);

/** Who took the least and the most time for a turn on average. Nobody when two are level in what the page shows. */
export function paceOf(rows: readonly TimeRow[]): { quick: SeatId | null; slow: SeatId | null } {
  const list = rows
    .flatMap(({ seat, averageMs }) => (averageMs === null ? [] : [{ seat, s: seconds(averageMs) }]))
    .sort((a, b) => a.s - b.s);
  const [first, second] = list;
  const [last, before] = [list.at(-1), list.at(-2)];
  return {
    quick: first !== undefined && second !== undefined && first.s < second.s ? first.seat : null,
    slow: last !== undefined && before !== undefined && last.s > before.s ? last.seat : null,
  };
}

/** A length of time as numbers with their units: at most two, and no seconds beside hours. */
export function timeParts(ms: number): { n: number; unit: string }[] {
  const all = seconds(ms);
  if (all < 3600) {
    const [min, s] = [Math.floor(all / 60), all % 60];
    return [
      ...(min === 0 ? [] : [{ n: min, unit: st('time.min') }]),
      ...(s === 0 && min > 0 ? [] : [{ n: s, unit: st('time.s') }]),
    ];
  }
  const minutes = Math.round(all / 60);
  const [h, min] = [Math.floor(minutes / 60), minutes % 60];
  return [{ n: h, unit: st('time.h') }, ...(min === 0 ? [] : [{ n: min, unit: st('time.min') }])];
}

export const timeText = (ms: number): string =>
  timeParts(ms)
    .map(({ n, unit }) => `${String(n)} ${unit}`)
    .join(' ');
