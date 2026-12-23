import { create } from 'zustand';
import { newDoc, type Doc } from './doc';
import type { MapShape } from '@/engine';

/** Drawings that are not stored yet, by the id of their map, so that leaving the editor loses nothing. */
interface DocsState {
  docs: Readonly<Record<string, Doc>>;
  update: (key: string, start: MapShape, step: (doc: Doc) => Doc) => void;
  drop: (key: string) => void;
}

/** The key of a map that has no id yet. */
export const NEW_MAP = 'new';

export const useDocs = create<DocsState>((set, get) => ({
  docs: {},
  update: (key, start, step) => {
    const doc = get().docs[key] ?? newDoc(start);
    const next = step(doc);
    if (next !== doc) set({ docs: { ...get().docs, [key]: next } });
  },
  drop: (key) => {
    set({ docs: Object.fromEntries(Object.entries(get().docs).filter(([k]) => k !== key)) });
  },
}));
