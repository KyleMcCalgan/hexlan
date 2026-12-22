import { create } from 'zustand';
import type { SoundName, SoundService } from '../platform';

interface SoundState {
  service: SoundService | null;
  on: boolean;
  setService: (service: SoundService) => void;
  setOn: (on: boolean) => void;
  /** Plays a sound now, or a moment later so that it fits what is on the screen. */
  play: (name: SoundName, delayMs?: number) => void;
}

/** Sound effects (D-077). `src/app` puts the platform's player here; without one everything is silent. */
export const useSoundStore = create<SoundState>((set, get) => ({
  service: null,
  on: false,
  setService: (service) => {
    set({ service, on: service.enabled() });
  },
  setOn: (on) => {
    get().service?.setEnabled(on);
    set({ on });
  },
  play: (name, delayMs) => {
    get().service?.play(name, delayMs);
  },
}));
export type { SoundName };
