import { create } from 'zustand';
import type { SecretId } from '../engine';
import type { BotLevel, Pace } from '../session';

interface ProfileState {
  /** This player's random id. Null until the device's storage has answered: a game begun before that has a guest. */
  playerId: SecretId | null;
  /** The colour chosen last (`#rrggbb`), for the next lobby. */
  paint: string | null;
  /** The computer opponent chosen last, and how fast it moves; null until the player has chosen. */
  opponent: BotLevel | null;
  pace: Pace | null;
  setOpponent: (opponent: BotLevel) => void;
  setPace: (pace: Pace) => void;
  setPlayerId: (playerId: SecretId) => void;
  setPaint: (paint: string) => void;
}

/** Who plays on this device (D-081). The name is `playerName` in the session store; `device.ts` keeps all of it. */
export const useProfileStore = create<ProfileState>((set) => ({
  playerId: null,
  paint: null,
  opponent: null,
  pace: null,
  setOpponent: (opponent) => {
    set({ opponent });
  },
  setPace: (pace) => {
    set({ pace });
  },
  setPlayerId: (playerId) => {
    set({ playerId });
  },
  setPaint: (paint) => {
    set({ paint });
  },
}));
