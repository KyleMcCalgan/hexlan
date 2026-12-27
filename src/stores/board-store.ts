import { create } from 'zustand';
import type { BoardChoice, BoardViewService } from '../platform';

interface BoardState {
  service: BoardViewService | null;
  /** Shared by games and replays. */
  choice: BoardChoice;
  setService: (service: BoardViewService) => void;
  setChoice: (choice: BoardChoice) => void;
}

/** Flat or 3D board (D-113). `src/app` puts the platform's memory here; without one the choice is not kept. */
export const useBoardStore = create<BoardState>((set, get) => ({
  service: null,
  choice: 'flat',
  setService: (service) => {
    set({ service, choice: service.choice() });
  },
  setChoice: (choice) => {
    get().service?.setChoice(choice);
    set({ choice });
  },
}));
