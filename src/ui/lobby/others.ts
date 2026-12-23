import type { SeatId } from '@/engine';
import type { LobbyState } from '@/protocol';
import { isPaintFree, paintOf } from '@/session';

export interface Other {
  name: string;
  paint: string;
}

/** Everybody else who has a colour, as the host counts them when it judges a choice. */
export function othersOf(lobby: LobbyState, except: SeatId): Other[] {
  return lobby.seats.flatMap(({ seat, name, colour, paint }) =>
    seat === except || colour === null ? [] : [{ name, paint: paintOf({ colour, paint }) }],
  );
}

/** Whose colour a paint is too close to, if anybody's. */
export function ownerOf(paint: string, others: readonly Other[]): Other | undefined {
  return others.find((o) => !isPaintFree(paint, [o.paint]));
}
