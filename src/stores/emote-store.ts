import { create } from 'zustand';
import type { SeatId } from '../engine';
import type { EmoteSetting } from '../platform';

interface EmoteState {
  service: EmoteSetting | null;
  /** Whether this phone shows emotes at all, plays their sounds and has the button for them. */
  on: boolean;
  /** Players this phone is deaf to, for one game only. Nobody is told. */
  muted: { game: string; seats: readonly SeatId[] };
  setService: (service: EmoteSetting) => void;
  setOn: (on: boolean) => void;
  /** `game` is the session's id: in another game everybody can be seen again. */
  setMuted: (game: string, seat: SeatId, muted: boolean) => void;
}

/** What this phone shows of the others' emotes (D-117). `src/app` puts the platform's memory here. */
export const useEmoteStore = create<EmoteState>((set, get) => ({
  service: null,
  on: true,
  muted: { game: '', seats: [] },
  setService: (service) => {
    set({ service, on: service.on() });
  },
  setOn: (on) => {
    get().service?.setOn(on);
    set({ on });
  },
  setMuted: (game, seat, muted) => {
    const others = mutedIn(get(), game).filter((s) => s !== seat);
    set({ muted: { game, seats: muted ? [...others, seat] : others } });
  },
}));

const NOBODY: readonly SeatId[] = [];
/** The players muted in this game. */
export const mutedIn = ({ muted }: Pick<EmoteState, 'muted'>, game: string): readonly SeatId[] =>
  muted.game === game ? muted.seats : NOBODY;
