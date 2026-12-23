import type { KeyboardEvent, MouseEvent } from 'react';
import type { GameView } from '@/engine';
import { t } from '@/i18n';
import { NumberToken } from '../board/NumberToken';
import { SeatMarker } from '../board/SeatMarker';
import { toPoints } from '../board/geometry';
import {
  HEX_SIZE,
  bounds,
  closedPath,
  coastlines,
  edgeEnds,
  edgeHexIds,
  hexPoint,
  hexPolygonCorners,
  vertexPoint,
} from './board-geometry';
import { colourIndex, harbourName, harbourRate, resourceName } from './format';
import { LitHex, type LitTile } from './LitHex';
import { CoastLight } from './SevenAlarm';
import { nearestSpot, tileAt, type Target } from './targets';
import { usePlaced } from './use-placed';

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
  targets: readonly Target[];
  /** The spot whose piece is shown as a preview. */
  chosen: Target | null;
  /** Tiles to outline. The ones that can be tapped have a look of their own here. */
  lit: readonly LitTile[];
  /** A 7 has been rolled: light runs around the island. */
  alarm: boolean;
  /** The spot that was tapped, or else the tile. Both are null for a tap on the sea. */
  onPick: (target: Target | null, tile: string | null) => void;
}

/** A tap this close to a spot is meant for it, in CSS pixels. */
const REACH = 22;

function spotNear(
  e: MouseEvent<SVGSVGElement>,
  targets: readonly Target[],
  tile: string | null,
): Target | null {
  const screen = e.currentTarget.getScreenCTM();
  if (screen === null) return null;
  const { x, y } = new DOMPoint(e.clientX, e.clientY).matrixTransform(screen.inverse());
  const tap = { x: x / HEX_SIZE, y: y / HEX_SIZE };
  if (tile !== null && tileAt(tap, [{ id: tile, at: hexPoint(tile, 1) }], 1)?.onNumber === true)
    return null;
  return nearestSpot(tap, targets, REACH / (screen.a * HEX_SIZE));
}

const PUFFS = 11;

/** A little ring of dust when a piece lands; the 3D board does the same in Dust.ts. */
function Dust({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`} aria-hidden="true">
      {Array.from({ length: PUFFS }, (_, i) => (
        <g key={i} transform={`rotate(${(i * 360) / PUFFS})`}>
          <circle className="puff" r={3.8 + (i % 3) * 0.8} />
        </g>
      ))}
    </g>
  );
}

/** The flat board: used when the 3D one cannot be drawn, or when the player prefers it. */
export function Board({ view, targets, chosen, lit, alarm, onPick }: BoardProps) {
  const placed = usePlaced(view.pieces);
  const hexIds = Object.keys(view.board.hexes).sort();
  const all = hexIds.flatMap((h) => hexPolygonCorners(h));
  const box = bounds(all, HEX_SIZE * 0.6);
  const mine = colourIndex(
    view.forSeat === 'public' ? 'c1' : (view.seats[view.forSeat]?.colour ?? 'c1'),
  );
  const seatOf = (id: string) =>
    colourIndex(view.seats[id as keyof typeof view.seats]?.colour ?? 'c1');

  return (
    <svg
      viewBox={`${box.minX.toFixed(1)} ${box.minY.toFixed(1)} ${box.width.toFixed(1)} ${box.height.toFixed(1)}`}
      role="group"
      aria-label={t('board.diagramLabel', { n: hexIds.length })}
      data-testid="board"
      data-renderer="flat"
      className="h-full w-full overflow-visible"
      onClick={(e) => {
        const at = e.target as Element;
        if (at.closest('[data-spot]') !== null) return;
        const tile = at.closest('[data-hex]')?.getAttribute('data-hex') ?? null;
        // The spots are small on a big board: a tap close to one means it, unless it is on the number of a tile.
        const spot = spotNear(e, targets, tile);
        onPick(spot, spot === null ? tile : null);
      }}
    >
      {alarm
        ? coastlines(hexIds).map((line, i) => <CoastLight key={i} line={closedPath(line)} />)
        : null}
      {hexIds.map((h) => {
        const cell = view.board.hexes[h];
        if (cell === undefined) return null;
        const c = hexPoint(h);
        return (
          <g key={h} data-hex={h}>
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
        const rate = t('trade.rate', { rate: harbourRate(view, hb.kind) });
        const label = hb.kind === 'generic' ? rate : `${rate} ${resourceName(hb.kind).slice(0, 3)}`;
        return (
          <g key={hb.edge} data-testid="harbour">
            <title>{harbourName(view, hb.kind)}</title>
            <line
              x1={a.x}
              y1={a.y}
              x2={out.x}
              y2={out.y}
              className="stroke-paper-50"
              strokeWidth="1"
            />
            <line
              x1={b.x}
              y1={b.y}
              x2={out.x}
              y2={out.y}
              className="stroke-paper-50"
              strokeWidth="1"
            />
            <text
              x={out.x}
              y={out.y + 2.5}
              textAnchor="middle"
              className="fill-paper-50"
              fontSize="9"
              fontWeight="700"
            >
              {label}
            </text>
          </g>
        );
      })}

      {/* Under the pieces, so that a house on the corner of a lit tile stays in sight. */}
      {lit
        .filter((tile) => tile.look !== 'choice')
        .map((tile) => (
          <LitHex key={tile.id} tile={tile} points={toPoints(hexPolygonCorners(tile.id))} />
        ))}

      {Object.entries(view.pieces.roads).map(([edge, seat]) => {
        const [a, b] = edgeEnds(edge);
        const isNew = placed.has(edge);
        return (
          <g key={edge}>
            {isNew ? <Dust x={(a.x + b.x) / 2} y={(a.y + b.y) / 2} /> : null}
            <g data-testid="road" className={isNew ? 'plop' : undefined}>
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
          </g>
        );
      })}

      {Object.entries(view.pieces.buildings).map(([vertex, b]) => {
        const p = vertexPoint(vertex);
        const r = b.kind === 'city' ? 8.5 : 5.5;
        const isNew = placed.has(vertex);
        return (
          <g key={`${vertex}-${b.kind}`}>
            {isNew ? <Dust x={p.x} y={p.y} /> : null}
            <g data-testid={b.kind} className={isNew ? 'plop' : undefined}>
              <circle
                cx={p.x}
                cy={p.y}
                r={r + 3}
                className="fill-paper-50 stroke-ink-900"
                strokeWidth="1"
              />
              <SeatMarker seat={seatOf(b.seat)} x={p.x} y={p.y} r={r} />
            </g>
          </g>
        );
      })}

      {(() => {
        const c = hexPoint(chosen?.piece === 'robber' ? chosen.id : view.robberHex);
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

      {targets.map((target) => {
        const pick = () => {
          onPick(target, null);
        };
        const common = {
          role: 'button',
          tabIndex: 0,
          'data-spot': target.id,
          'data-piece': target.piece,
          'data-chosen': target.id === chosen?.id,
          'data-testid': `target-${target.kind}`,
          'aria-label': target.label,
          onClick: pick,
          onKeyDown: (e: KeyboardEvent) => {
            if (e.key === 'Enter' || e.key === ' ') pick();
          },
        };
        if (target.kind === 'vertex') {
          const p = vertexPoint(target.id);
          if (target.id === chosen?.id) {
            const r = target.piece === 'city' ? 8.5 : 5.5;
            return (
              <g key={target.id} {...common} className="cursor-pointer">
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={r + 5}
                  className="fill-gold-300 stroke-ink-900"
                  strokeWidth="1.5"
                />
                <SeatMarker seat={mine} x={p.x} y={p.y} r={r} />
              </g>
            );
          }
          return (
            <circle
              key={target.id}
              {...common}
              cx={p.x}
              cy={p.y}
              r="8"
              className="cursor-pointer fill-paper-50/40 stroke-accent-600 hover:fill-gold-300"
              strokeWidth="3"
            />
          );
        }
        if (target.kind === 'hex') {
          const c = hexPoint(target.id);
          return (
            <polygon
              key={target.id}
              {...common}
              points={toPoints(
                hexPolygonCorners(target.id).map((p) => ({
                  x: c.x + (p.x - c.x) * 0.92,
                  y: c.y + (p.y - c.y) * 0.92,
                })),
              )}
              className="cursor-pointer fill-paper-50/30 stroke-accent-600 hover:fill-paper-50/60"
              strokeWidth="3"
              strokeDasharray="5 3"
            />
          );
        }
        const [a, b] = edgeEnds(target.id);
        // Short of the corners, which may be spots of their own.
        const part = (k: number) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
        const [from, to] = [part(0.24), part(0.76)];
        const ends = { x1: from.x, y1: from.y, x2: to.x, y2: to.y };
        if (target.id === chosen?.id) {
          return (
            <g key={target.id} {...common} className="cursor-pointer">
              <line {...ends} className="stroke-ink-900" strokeWidth="13" />
              <line {...ends} className="stroke-gold-300" strokeWidth="10.5" />
              <line {...ends} className={SEAT_STROKE[mine]} strokeWidth="5" />
            </g>
          );
        }
        return (
          <g key={target.id} {...common} className="cursor-pointer opacity-70 hover:opacity-100">
            <line {...ends} className="stroke-paper-50" strokeWidth="11" strokeOpacity="0.85" />
            <line {...ends} className="stroke-accent-600" strokeWidth="5" strokeDasharray="4 3" />
          </g>
        );
      })}
    </svg>
  );
}
