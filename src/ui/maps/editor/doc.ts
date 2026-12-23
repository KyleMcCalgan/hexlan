import type { EdgeId, HexId, MapShape } from '@/engine';
import { MAP_LIMITS } from '@/session';
import { paint, sameShape, togglePort, withPorts, type Stop } from './shape';

/** A drawing with all its steps. Pure: every function gives a new one. */
export interface Doc {
  shape: MapShape;
  past: readonly MapShape[];
  future: readonly MapShape[];
  /** The stroke under the finger; it becomes one step when the finger is lifted. */
  stroke: { land: boolean; from: MapShape } | null;
  stopped: Stop | null;
}

const MOST_STEPS = 200;

export const newDoc = (shape: MapShape): Doc => ({
  shape,
  past: [],
  future: [],
  stroke: null,
  stopped: null,
});

/** One step on. Nothing to undo when nothing has changed. */
export function change(doc: Doc, shape: MapShape): Doc {
  if (sameShape(doc.shape, shape)) return { ...doc, stopped: null };
  const past = [...doc.past, doc.shape].slice(-MOST_STEPS);
  return { shape, past, future: [], stroke: null, stopped: null };
}

export function undo(doc: Doc): Doc {
  const shape = doc.past.at(-1);
  if (shape === undefined || doc.stroke !== null) return doc;
  const future = [doc.shape, ...doc.future];
  return { shape, past: doc.past.slice(0, -1), future, stroke: null, stopped: null };
}

export function redo(doc: Doc): Doc {
  const [shape, ...future] = doc.future;
  if (shape === undefined || doc.stroke !== null) return doc;
  return { shape, past: [...doc.past, doc.shape], future, stroke: null, stopped: null };
}

/** The first hex decides: from land the stroke takes away, from water it adds. */
export function beginStroke(doc: Doc, hex: HexId): Doc {
  const land = !doc.shape.tiles.includes(hex);
  return stroke({ ...doc, stroke: { land, from: doc.shape }, stopped: null }, [hex]);
}

export function stroke(doc: Doc, hexes: readonly HexId[]): Doc {
  if (doc.stroke === null) return doc;
  const { land, from } = doc.stroke;
  const { tiles, stopped } = paint(doc.shape.tiles, hexes, land);
  // Always from the harbours of the start, so nothing depends on the way the finger took.
  return { ...doc, shape: withPorts(tiles, from.ports), stopped: stopped ?? doc.stopped };
}

export function endStroke(doc: Doc): Doc {
  if (doc.stroke === null) return doc;
  const { stopped } = doc;
  return { ...change({ ...doc, shape: doc.stroke.from, stroke: null }, doc.shape), stopped };
}

/** A second finger has come: it was no stroke. */
export const cancelStroke = (doc: Doc): Doc =>
  doc.stroke === null ? doc : { ...doc, shape: doc.stroke.from, stroke: null, stopped: null };

/** A tap on the coast: a harbour more or less, or why not. */
export function tapPort(doc: Doc, edge: EdgeId): Doc {
  const shape = togglePort(doc.shape, edge);
  if (shape !== doc.shape) return change(doc, shape);
  const full = doc.shape.ports.length >= MAP_LIMITS.maxPorts;
  return { ...doc, stopped: full ? 'manyPorts' : 'closePorts' };
}
