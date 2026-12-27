import { create } from 'zustand';
import type { RoomMemoryService } from '../platform';

interface RoomState {
  memory: RoomMemoryService | null;
  /** The code of the link that opened the app, until it is used or put away. */
  invite: string | null;
  setMemory: (memory: RoomMemoryService) => void;
  setInvite: (invite: string | null) => void;
}

/** What this device knows about rooms for online play (ADR-014). `src/app` puts the platform's memory here. */
export const useRoomStore = create<RoomState>((set) => ({
  memory: null,
  invite: null,
  setMemory: (memory) => {
    set({ memory });
  },
  setInvite: (invite) => {
    set({ invite });
  },
}));
