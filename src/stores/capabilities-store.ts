import { create } from 'zustand';
import type { QrScannerService } from '../platform';

interface CapabilitiesState {
  scanner: QrScannerService | null;
  /** This phone turns its screen off during a game, and nothing the app does can stop it. */
  screenSleeps: boolean;
  setScanner: (scanner: QrScannerService) => void;
  setScreenSleeps: (screenSleeps: boolean) => void;
}

/** Platform capabilities the UI needs, put here by `src/app` (the UI never builds platform code). */
export const useCapabilitiesStore = create<CapabilitiesState>((set) => ({
  scanner: null,
  screenSleeps: false,
  setScanner: (scanner) => {
    set({ scanner });
  },
  setScreenSleeps: (screenSleeps) => {
    set({ screenSleeps });
  },
}));
