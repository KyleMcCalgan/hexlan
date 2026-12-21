import { create } from 'zustand';
import type { QrScannerService } from '../platform';

interface CapabilitiesState {
  scanner: QrScannerService | null;
  setScanner: (scanner: QrScannerService) => void;
}

/** Platform capabilities the UI needs, put here by `src/app` (the UI never builds platform code). */
export const useCapabilitiesStore = create<CapabilitiesState>((set) => ({
  scanner: null,
  setScanner: (scanner) => {
    set({ scanner });
  },
}));
