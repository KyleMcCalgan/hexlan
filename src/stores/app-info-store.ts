import { create } from 'zustand';

export interface VersionInfo {
  appVersion: string;
  commit: string;
  protocolVersion: number;
  rulesVersion: number;
  saveFormatVersion: number;
  platformKind: string;
  buildTarget: string;
}

interface AppInfoState {
  info: VersionInfo | null;
  setInfo: (info: VersionInfo) => void;
}

export const useAppInfoStore = create<AppInfoState>((set) => ({
  info: null,
  setInfo: (info) => {
    set({ info });
  },
}));
