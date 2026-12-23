import { create } from 'zustand';
import type { SecretId } from '../engine';

interface ProfileState {
  /** This player's random id. Null until the device's storage has answered: a game begun before that has a guest. */
  playerId: SecretId | null;
  /** The colour chosen last (`#rrggbb`), for the next lobby. */
  paint: string | null;
  setPlayerId: (playerId: SecretId) => void;
  setPaint: (paint: string) => void;
}

/** Who plays on this device (D-081). The name is `playerName` in the session store; `device.ts` keeps all of it. */
export const useProfileStore = create<ProfileState>((set) => ({
  playerId: null,
  paint: null,
  setPlayerId: (playerId) => {
    set({ playerId });
  },
  setPaint: (paint) => {
    set({ paint });
  },
}));
