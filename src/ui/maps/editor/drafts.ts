import { create } from 'zustand';
import { newDoc, type Doc } from './doc';
import type { Fog, MapShape } from '@/engine';

/** Drawings that are not stored yet, by the id of their map, so that leaving the editor loses nothing. */
interface DocsState {
  docs: Readonly<Record<string, Doc>>;
  /** Fog that has been changed (D-129); null for none. Without an entry it is as the map has it. */
  fogs: Readonly<Record<string, Fog | null>>;
  setFog: (key: string, fog: Fog | null) => void;
  update: (key: string, start: MapShape, step: (doc: Doc) => Doc) => void;
  drop: (key: string) => void;
}

/** The key of a map that has no id yet. */
export const NEW_MAP = 'new';

export const useDocs = create<DocsState>((set, get) => ({
  docs: {},
  fogs: {},
  setFog: (key, fog) => {
    set({ fogs: { ...get().fogs, [key]: fog } });
  },
  update: (key, start, step) => {
    const doc = get().docs[key] ?? newDoc(start);
    const next = step(doc);
    if (next !== doc) set({ docs: { ...get().docs, [key]: next } });
  },
  drop: (key) => {
    const without = <T>(of: Readonly<Record<string, T>>) =>
      Object.fromEntries(Object.entries(of).filter(([k]) => k !== key));
    set({ docs: without(get().docs), fogs: without(get().fogs) });
  },
}));
