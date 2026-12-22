import type { GameHints, GameView } from '@/engine';
import { t } from '@/i18n';
import { edgeEnds, edgeHexIds, hexPoint, vertexHexIds, vertexPoint } from './board-geometry';
import type { Point } from '../board/geometry';

export type PlaceMode = 'road' | 'settlement' | 'city' | 'robber' | null;

/** A spot the player may tap now. `ends` are board positions with a tile size of 1: one point, or a road's two. */
export interface Target {
  kind: 'vertex' | 'edge' | 'hex';
  id: string;
  label: string;
  ends: [Point] | [Point, Point];
}

export function terrainLabel(view: GameView, id: string): string {
  const cell = view.board.hexes[id];
  if (cell === undefined) return t('board.sea');
  const terrain = t(`terrain.${cell.terrain}`);
  return cell.token === null ? terrain : `${terrain} ${String(cell.token)}`;
}

export function targetsFor(view: GameView, hints: GameHints, mode: PlaceMode): Target[] {
  const near = (ids: string[]) =>
    ids
      .filter((h) => view.board.hexes[h] !== undefined)
      .map((h) => terrainLabel(view, h))
      .join(', ');
  switch (mode) {
    case 'settlement':
    case 'city':
      return (mode === 'city' ? hints.cityVertices : hints.settlementVertices).map((id) => ({
        kind: 'vertex',
        id,
        label: t('board.spot.vertex', { hexes: near(vertexHexIds(id)) }),
        ends: [vertexPoint(id, 1)],
      }));
    case 'road':
      return hints.roadEdges.map((id) => ({
        kind: 'edge',
        id,
        label: t('board.spot.edge', { hexes: near(edgeHexIds(id)) }),
        ends: edgeEnds(id, 1),
      }));
    case 'robber':
      return hints.robberHexes.map((id) => ({
        kind: 'hex',
        id,
        label: t('board.moveRobber', { hex: terrainLabel(view, id) }),
        ends: [hexPoint(id, 1)],
      }));
    case null:
      return [];
  }
}

function distance(p: Point, ends: readonly Point[]): number {
  const [a, b] = ends;
  if (a === undefined) return Infinity;
  if (b === undefined) return Math.hypot(p.x - a.x, p.y - a.y);
  const length = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
  const along = ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / (length || 1);
  const k = Math.min(1, Math.max(0, along));
  return Math.hypot(p.x - a.x - k * (b.x - a.x), p.y - a.y - k * (b.y - a.y));
}

/**
 * The spot a tap was meant for: the nearest one within `reach` pixels. Spots sit closer together on a small phone
 * than a finger is wide, so the nearest wins and not whichever happens to lie on top.
 */
export function nearestSpot<T extends { ends: readonly Point[] }>(
  tap: Point,
  spots: readonly T[],
  reach: number,
): T | null {
  let best: T | null = null;
  let nearest = reach;
  for (const spot of spots) {
    const d = distance(tap, spot.ends);
    if (d <= nearest) {
      nearest = d;
      best = spot;
    }
  }
  return best;
}
