import { create } from 'zustand';
import type { ColourId, SecretId } from '../engine';

interface ProfileState {
  /** This player's random id. Null until the device's storage has answered: a game begun before that has a guest. */
  playerId: SecretId | null;
  /** The colour chosen last, for the next lobby. */
  colour: ColourId | null;
  setPlayerId: (playerId: SecretId) => void;
  setColour: (colour: ColourId) => void;
}

/** Who plays on this device (D-081). The name is `playerName` in the session store; `device.ts` keeps all of it. */
export const useProfileStore = create<ProfileState>((set) => ({
  playerId: null,
  colour: null,
  setPlayerId: (playerId) => {
    set({ playerId });
  },
  setColour: (colour) => {
    set({ colour });
  },
}));
