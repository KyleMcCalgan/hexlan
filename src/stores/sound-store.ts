import { create } from 'zustand';
import type { SoundName, SoundService } from '../platform';

interface SoundState {
  service: SoundService | null;
  /** From 0, silent, to 1, full. */
  volume: number;
  setService: (service: SoundService) => void;
  setVolume: (volume: number) => void;
  /** Plays a sound now, or a moment later so that it fits what is on the screen. */
  play: (name: SoundName, delayMs?: number, rate?: number) => void;
}

/** Sound effects (D-077). `src/app` puts the platform's player here; without one everything is silent. */
export const useSoundStore = create<SoundState>((set, get) => ({
  service: null,
  volume: 0,
  setService: (service) => {
    set({ service, volume: service.volume() });
  },
  setVolume: (volume) => {
    get().service?.setVolume(volume);
    set({ volume });
  },
  play: (name, delayMs, rate) => {
    get().service?.play(name, delayMs, rate);
  },
}));
export type { SoundName };
