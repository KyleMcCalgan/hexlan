import type { GameHints, GameView } from '@/engine';
import { t } from '@/i18n';
import { NumberToken } from '../board/NumberToken';
import { SeatMarker } from '../board/SeatMarker';
import { toPoints } from '../board/geometry';
import {
  HEX_SIZE,
  bounds,
  edgeEnds,
  edgeHexIds,
  hexPoint,
  hexPolygonCorners,
  vertexHexIds,
  vertexPoint,
} from './board-geometry';
import { colourIndex, resourceName } from './format';

export type PlaceMode = 'road' | 'settlement' | 'city' | 'robber' | null;

const TERRAIN_FILL = {
  forest: 'fill-terrain-lumber',
  pasture: 'fill-terrain-wool',
  fields: 'fill-terrain-grain',
  hills: 'fill-terrain-brick',
  mountains: 'fill-terrain-ore',
  desert: 'fill-terrain-desert',
} as const;
const SEAT_STROKE = {
  1: 'stroke-seat-1',
  2: 'stroke-seat-2',
  3: 'stroke-seat-3',
  4: 'stroke-seat-4',
} as const;

interface BoardProps {
  view: GameView;
  hints: GameHints;
  mode: PlaceMode;
  onVertex: (id: string) => void;
  onEdge: (id: string) => void;
  onHex: (id: string) => void;
}

function terrainLabel(view: GameView, id: string): string {
  const cell = view.board.hexes[id];
  if (cell === undefined) return t('board.sea');
  const terrain = t(`terrain.${cell.terrain}`);
  return cell.token === null ? terrain : `${terrain} ${String(cell.token)}`;
}

/** The island with its pieces, the robber, harbours and, while placing, the legal spots. */
export function Board({ view, hints, mode, onVertex, onEdge, onHex }: BoardProps) {
  const hexIds = Object.keys(view.board.hexes).sort();
  const all = hexIds.flatMap((h) => hexPolygonCorners(h));
  const box = bounds(all, HEX_SIZE * 0.6);
  const seatOf = (id: string) =>
    colourIndex(view.seats[id as keyof typeof view.seats]?.colour ?? 'c1');
  const near = (ids: string[]) =>
    ids
      .filter((h) => view.board.hexes[h] !== undefined)
      .map((h) => terrainLabel(view, h))
      .join(', ');

  const vertexTargets =
    mode === 'settlement' ? hints.settlementVertices : mode === 'city' ? hints.cityVertices : [];
  const edgeTargets = mode === 'road' ? hints.roadEdges : [];
  const hexTargets = mode === 'robber' ? hints.robberHexes : [];

  return (
    <svg
      viewBox={`${box.minX.toFixed(1)} ${box.minY.toFixed(1)} ${box.width.toFixed(1)} ${box.height.toFixed(1)}`}
      role="group"
      aria-label={t('board.diagramLabel')}
      data-testid="board"
      className="h-auto w-full rounded-md border border-ink-900/20 bg-sea-300"
    >
      {hexIds.map((h) => {
        const cell = view.board.hexes[h];
        if (cell === undefined) return null;
        const c = hexPoint(h);
        return (
          <g key={h}>
            <polygon
              points={toPoints(hexPolygonCorners(h))}
              className={`${TERRAIN_FILL[cell.terrain]} stroke-ink-900/60`}
              strokeWidth="1.2"
            />
            <text
              x={c.x}
              y={c.y - HEX_SIZE * 0.52}
              textAnchor="middle"
              className="fill-ink-900"
              fontSize="7"
            >
              {t(`terrain.${cell.terrain}`)}
            </text>
            {cell.token === null ? null : (
              <NumberToken value={cell.token} x={c.x} y={c.y + 2} size={HEX_SIZE} />
            )}
          </g>
        );
      })}

      {view.board.harbours.map((hb) => {
        const [a, b] = edgeEnds(hb.edge);
        const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        const sea = edgeHexIds(hb.edge).find((h) => view.board.hexes[h] === undefined);
        const land = edgeHexIds(hb.edge).find((h) => view.board.hexes[h] !== undefined);
        const from = hexPoint(land ?? sea ?? 'h0,0');
        const out = { x: mid.x + (mid.x - from.x) * 0.55, y: mid.y + (mid.y - from.y) * 0.55 };
        const label = hb.kind === 'generic' ? '3:1' : `2:1 ${resourceName(hb.kind).slice(0, 3)}`;
        return (
          <g key={hb.edge} data-testid="harbour">
            <title>
              {hb.kind === 'generic'
                ? t('board.harbour.generic')
                : t('board.harbour.resource', { resource: resourceName(hb.kind) })}
            </title>
            <line
              x1={a.x}
              y1={a.y}
              x2={out.x}
              y2={out.y}
              className="stroke-ink-900/70"
              strokeWidth="1"
            />
            <line
              x1={b.x}
              y1={b.y}
              x2={out.x}
              y2={out.y}
              className="stroke-ink-900/70"
              strokeWidth="1"
            />
            <text
              x={out.x}
              y={out.y + 2.5}
              textAnchor="middle"
              className="fill-ink-900"
              fontSize="7"
              fontWeight="700"
            >
              {label}
            </text>
          </g>
        );
      })}

      {Object.entries(view.pieces.roads).map(([edge, seat]) => {
        const [a, b] = edgeEnds(edge);
        return (
          <g key={edge} data-testid="road">
            <line
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              className="stroke-ink-900"
              strokeWidth="7.5"
            />
            <line
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              className={SEAT_STROKE[seatOf(seat)]}
              strokeWidth="4.5"
            />
          </g>
        );
      })}

      {Object.entries(view.pieces.buildings).map(([vertex, b]) => {
        const p = vertexPoint(vertex);
        const r = b.kind === 'city' ? 8.5 : 5.5;
        return (
          <g key={vertex} data-testid={b.kind}>
            <circle
              cx={p.x}
              cy={p.y}
              r={r + 3}
              className="fill-paper-50 stroke-ink-900"
              strokeWidth="1"
            />
            <SeatMarker seat={seatOf(b.seat)} x={p.x} y={p.y} r={r} />
          </g>
        );
      })}

      {(() => {
        const c = hexPoint(view.robberHex);
        return (
          <g data-testid="robber">
            <title>{t('board.robber')}</title>
            <circle
              cx={c.x - 14}
              cy={c.y + 12}
              r="6.5"
              className="fill-ink-900 stroke-paper-50"
              strokeWidth="1.2"
            />
            <text
              x={c.x - 14}
              y={c.y + 14.5}
              textAnchor="middle"
              className="fill-paper-50"
              fontSize="7"
              fontWeight="700"
            >
              R
            </text>
          </g>
        );
      })()}

      {hexTargets.map((h) => {
        const c = hexPoint(h);
        return (
          <polygon
            key={h}
            role="button"
            tabIndex={0}
            data-testid="target-hex"
            aria-label={t('board.moveRobber', { hex: terrainLabel(view, h) })}
            points={toPoints(
              hexPolygonCorners(h).map((p) => ({
                x: c.x + (p.x - c.x) * 0.92,
                y: c.y + (p.y - c.y) * 0.92,
              })),
            )}
            className="cursor-pointer fill-paper-50/30 stroke-accent-600 hover:fill-paper-50/60"
            strokeWidth="3"
            strokeDasharray="5 3"
            onClick={() => {
              onHex(h);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') onHex(h);
            }}
          />
        );
      })}

      {edgeTargets.map((e) => {
        const [a, b] = edgeEnds(e);
        return (
          <g
            key={e}
            role="button"
            tabIndex={0}
            data-testid="target-edge"
            aria-label={t('board.spot.edge', { hexes: near(edgeHexIds(e)) })}
            className="cursor-pointer"
            onClick={() => {
              onEdge(e);
            }}
            onKeyDown={(ev) => {
              if (ev.key === 'Enter' || ev.key === ' ') onEdge(e);
            }}
          >
            <line
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              className="stroke-paper-50"
              strokeWidth="11"
              strokeOpacity="0.85"
            />
            <line
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              className="stroke-accent-600"
              strokeWidth="5"
              strokeDasharray="4 3"
            />
          </g>
        );
      })}

      {vertexTargets.map((v) => {
        const p = vertexPoint(v);
        return (
          <circle
            key={v}
            role="button"
            tabIndex={0}
            data-testid="target-vertex"
            aria-label={t('board.spot.vertex', { hexes: near(vertexHexIds(v)) })}
            cx={p.x}
            cy={p.y}
            r="8"
            className="cursor-pointer fill-paper-50 stroke-accent-600"
            strokeWidth="3"
            onClick={() => {
              onVertex(v);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') onVertex(v);
            }}
          />
        );
      })}
    </svg>
  );
}
