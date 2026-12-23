import { createContext, useContext } from 'react';
import type { ColourId } from '@/engine';
import type { LobbyState } from '@/protocol';
import { CLASSIC_PAINT, paintOf } from '@/session';

/** The players' colours as `#rrggbb`, by the number of their shape (seat 1 to 4 is index 0 to 3). */
export type Paints = readonly [string, string, string, string];

export const CLASSIC_PAINTS: Paints = [
  CLASSIC_PAINT.c1,
  CLASSIC_PAINT.c2,
  CLASSIC_PAINT.c3,
  CLASSIC_PAINT.c4,
];

export function paintsOf(lobby: LobbyState | null): Paints {
  const of = (colour: ColourId) =>
    paintOf({ colour, paint: lobby?.seats.find((s) => s.colour === colour)?.paint });
  return [of('c1'), of('c2'), of('c3'), of('c4')];
}

export const PaintsContext = createContext<Paints>(CLASSIC_PAINTS);

/** The players' colours as values, for what cannot use the `seat-1` to `seat-4` colours of the style sheet. */
export const usePaints = (): Paints => useContext(PaintsContext);
