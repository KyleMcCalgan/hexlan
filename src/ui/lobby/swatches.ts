import type { StringKey } from '@/i18n';
import { CLASSIC_PAINT } from '@/session';

/**
 * The ready-made colours (D-090): the classic four and eight more. All twelve are further apart than the limit, so
 * any four players can have one each, and none is close to the land or the sea. A unit test holds both rules.
 */
export const SWATCHES: readonly { name: StringKey; paint: string }[] = [
  { name: 'colour.c1', paint: CLASSIC_PAINT.c1 },
  { name: 'colour.c2', paint: CLASSIC_PAINT.c2 },
  { name: 'colour.c3', paint: CLASSIC_PAINT.c3 },
  { name: 'colour.c4', paint: CLASSIC_PAINT.c4 },
  { name: 'colour.orange', paint: '#ff9600' },
  { name: 'colour.yellow', paint: '#ffe11f' },
  { name: 'colour.green', paint: '#0b570b' },
  { name: 'colour.teal', paint: '#168b72' },
  { name: 'colour.sky', paint: '#64b4e6' },
  { name: 'colour.purple', paint: '#5b2599' },
  { name: 'colour.brown', paint: '#7d3c0c' },
  { name: 'colour.black', paint: '#2b2d33' },
];
