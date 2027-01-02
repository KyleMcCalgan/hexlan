import type { MapShape } from '@/engine';
import { toPoints, type Point } from '../board/geometry';
import {
  edgeEnds,
  edgeHexIds,
  hexPoint,
  hexPolygonCorners,
  parseHex,
} from '../game/board-geometry';

/** Size of a hex in the picture's own units; the strokes in maps.css go with it. */
const SIZE = 10;
/** Room around the land for the shallow water. */
const PAD = 9;
/** A small island stays small beside a large one, instead of filling the picture with a few big tiles. */
const LEAST = { width: 112, height: 84 };

export interface Harbour {
  /** Where the sign stands, on the water. */
  at: Point;
  /** The two planks from the coast to it, as an SVG path. */
  dock: string;
}

export interface Thumb {
  viewBox: string;
  /** The land as SVG paths, in three shades so that no two neighbours are alike. */
  land: [string, string, string];
  /** The tiles in fog, over the land. */
  fog: string;
  harbours: Harbour[];
}

const at = (p: Point) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`;

/** What to draw for a small picture of a shape: any shape, also several islands or one with lakes. */
export function thumbOf(shape: MapShape): Thumb {
  const land: Thumb['land'] = ['', '', ''];
  const shades = [0, 1, 2] as const;
  let fog = '';
  const fogged = new Set(shape.fogged);
  const points: Point[] = [];
  for (const id of shape.tiles) {
    const corners = hexPolygonCorners(id, SIZE);
    points.push(...corners);
    if (fogged.has(id)) fog += `M${toPoints(corners)}z`;
    const { q, r } = parseHex(id) ?? { q: 0, r: 0 };
    land[shades[(((q - r) % 3) + 3) % 3] ?? 0] += `M${toPoints(corners)}z`;
  }
  const tiles = new Set(shape.tiles);
  const harbours = shape.ports.map((edge): Harbour => {
    const [a, b] = edgeEnds(edge, SIZE);
    const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const inland = hexPoint(edgeHexIds(edge).find((h) => tiles.has(h)) ?? '', SIZE);
    // From the middle of the tile to its side, and two thirds as far again out to sea.
    const sign = {
      x: middle.x + (middle.x - inland.x) * 0.7,
      y: middle.y + (middle.y - inland.y) * 0.7,
    };
    return { at: sign, dock: `M${at(a)}L${at(sign)}L${at(b)}` };
  });
  points.push(...harbours.map((h) => h.at));
  return { viewBox: frame(points), land, fog, harbours };
}

function frame(points: readonly Point[]): string {
  const side = (values: number[], least: number): [number, number] => {
    if (values.length === 0) return [-least / 2, least];
    const min = Math.min(...values);
    const max = Math.max(...values);
    const length = Math.max(least, max - min + 2 * PAD);
    return [(min + max - length) / 2, length];
  };
  const [x, width] = side(
    points.map((p) => p.x),
    LEAST.width,
  );
  const [y, height] = side(
    points.map((p) => p.y),
    LEAST.height,
  );
  return [x, y, width, height].map((n) => n.toFixed(1)).join(' ');
}
