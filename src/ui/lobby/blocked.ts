import { isPaintFree } from '@/session';
import { hsvToHex } from './colour';

export const COLUMNS = 40;
export const ROWS = 30;

export interface Run {
  row: number;
  from: number;
  length: number;
}

/**
 * The parts of the square that are too close to somebody's colour, for this hue: a grid of cells judged at their
 * middle, neighbours in a row joined.
 */
export function blockedRuns(hue: number, taken: readonly string[]): Run[] {
  if (taken.length === 0) return [];
  const runs: Run[] = [];
  for (let row = 0; row < ROWS; row += 1) {
    let open: Run | null = null;
    for (let column = 0; column < COLUMNS; column += 1) {
      const paint = hsvToHex({ h: hue, s: (column + 0.5) / COLUMNS, v: 1 - (row + 0.5) / ROWS });
      if (isPaintFree(paint, taken)) open = null;
      else if (open === null) {
        open = { row, from: column, length: 1 };
        runs.push(open);
      } else open.length += 1;
    }
  }
  return runs;
}
