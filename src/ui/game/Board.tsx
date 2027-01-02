import type { KeyboardEvent, MouseEvent } from 'react';
import type { GameView } from '@/engine';
import { t } from '@/i18n';
import { HarbourSign } from '../board/HarbourSign';
import { NumberToken } from '../board/NumberToken';
import { CityShape, HouseShape, RoadShape } from '../board/PieceShapes';
import { HARBOUR_BOX, ROBBER_BOX, TERRAIN_BOX, type PictureBox } from '../board/picture-boxes';
import { harbourPicture, robberPicture, terrainPicture } from '../board/pictures';
import { toPoints, type Point } from '../board/geometry';
import {
  HEX_SIZE,
  closedPath,
  coastlines,
  edgeEnds,
  hexPoint,
  hexPolygonCorners,
  vertexPoint,
} from './board-geometry';
import { boxOf, harbourSpots, outline, turn, unturn } from './flat-geometry';
import { colourIndex, harbourName, harbourRate } from './format';
import { LitHex, type LitTile } from './LitHex';
import { CoastLight } from './SevenAlarm';
import { roadMeant } from './road-tap';
import { FlatRoute } from './RouteGlow';
import { nearestSpot, tileAt, type AnyTarget } from './targets';
import { FlatDim, payingTiles } from './TileDim';
import { useFound, useMoved, usePlaced } from './use-placed';

interface BoardProps {
  view: GameView;
  targets: readonly AnyTarget[];
  /** The spot whose piece is shown as a preview. */
  chosen: AnyTarget | null;
  /** The tile over which another player holds the robber (D-130). */
  held?: string | null;
  /** The edge of the ship that has been picked up to be moved. */
  carried?: string | null;
  /** Tiles to outline. */
  lit: readonly LitTile[];
  /** A 7 has been rolled: light runs around the island. */
  alarm: boolean;
  /** Shown a quarter turned, for a long map on an upright screen. */
  turned?: boolean;
  /** The spot that was tapped, or else the tile. Both are null for a tap on the sea. */
  onPick: (target: AnyTarget | null, tile: string | null) => void;
  /** The route to light up, and what a tap on a road piece does. Left out where roads cannot be asked about. */
  route?: readonly string[];
  onRoad?: (edge: string) => void;
}

/** A tap this close to a spot is meant for it, in CSS pixels. */
const REACH = 22;
/** How far the dust of a landing piece lies from it, and how far the robber stands behind the middle of a number. */
const PUFFS = 11;
const ROBBER_BACK = HEX_SIZE * 0.2;

/** What a tap beside the spots themselves is about: a spot, a road piece, or neither. */
function meantBy(
  e: MouseEvent<SVGSVGElement>,
  targets: readonly AnyTarget[],
  roads: readonly string[],
  tile: string | null,
  turned: boolean,
): { spot: AnyTarget | null; road: string | null } {
  const screen = e.currentTarget.getScreenCTM();
  if (screen === null) return { spot: null, road: null };
  const drawn = new DOMPoint(e.clientX, e.clientY).matrixTransform(screen.inverse());
  const { x, y } = unturn(drawn, turned);
  const tap = { x: x / HEX_SIZE, y: y / HEX_SIZE };
  if (tile !== null && tileAt(tap, [{ id: tile, at: hexPoint(tile, 1) }], 1)?.onNumber === true)
    return { spot: null, road: null };
  const pixels = screen.a * HEX_SIZE;
  const road = roadMeant(tap, roads, targets, { unit: 1, pixels, at: (p) => p });
  return { spot: road === null ? nearestSpot(tap, targets, REACH / pixels) : null, road };
}

/** A little ring of dust when a piece lands; the 3D board does the same in Dust.ts. */
function Dust({ x, y }: Point) {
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

/** A picture taken from the 3D models, around the point of the drawing it belongs to. */
function Picture({ href, at, box }: { href: string; at: Point; box: PictureBox }) {
  return (
    <image
      href={href}
      x={at.x + box.left * HEX_SIZE}
      y={at.y + box.top * HEX_SIZE}
      width={(box.right - box.left) * HEX_SIZE}
      height={(box.bottom - box.top) * HEX_SIZE}
      pointerEvents="none"
    />
  );
}

/** The flat board: used when the 3D one cannot be drawn, or when the player prefers it. */
export function Board({
  view,
  targets,
  chosen,
  held = null,
  lit,
  alarm,
  turned = false,
  onPick,
  route = [],
  onRoad,
}: BoardProps) {
  const placed = usePlaced(view.pieces);
  const hexIds = Object.keys(view.board.hexes).sort();
  const land = new Set(hexIds);
  const harbourEdges = view.board.harbours.map((h) => h.edge);
  const box = boxOf(outline(hexIds, harbourEdges, turned));
  const mine = colourIndex(
    view.forSeat === 'public' ? 'c1' : (view.seats[view.forSeat]?.colour ?? 'c1'),
  );
  const seatOf = (id: string) =>
    colourIndex(view.seats[id as keyof typeof view.seats]?.colour ?? 'c1');
  const centre = (id: string) => turn(hexPoint(id), turned);
  const corners = (id: string) => hexPolygonCorners(id).map((p) => turn(p, turned));
  const vertex = (id: string) => turn(vertexPoint(id), turned);
  const ends = (id: string) => edgeEnds(id).map((p) => turn(p, turned)) as [Point, Point];
  // Back to front, so that trees and rocks stand in front of what lies behind them.
  const tiles = [...hexIds].sort((a, b) => centre(a).y - centre(b).y || centre(a).x - centre(b).x);
  const spots = harbourSpots(harbourEdges, land, turned);
  // Lifted while somebody is trying tiles, and let fall where it is put down.
  const lifted = chosen?.piece === 'robber' ? chosen.id : held;
  const robberHex = lifted ?? view.robberHex;
  const robberFell = useMoved(view.robberHex ?? '') && lifted === null;
  const found = useFound(view.board);
  const upgraded = chosen?.piece === 'city' ? chosen.id : null;
  const buildings = Object.entries(view.pieces.buildings).sort(
    ([a], [b]) => vertex(a).y - vertex(b).y,
  );

  return (
    <svg
      viewBox={`${box.minX.toFixed(1)} ${box.minY.toFixed(1)} ${box.width.toFixed(1)} ${box.height.toFixed(1)}`}
      role="group"
      aria-label={t('board.diagramLabel', { n: hexIds.length })}
      data-testid="board"
      data-renderer="flat"
      data-turned={turned}
      className="h-full w-full overflow-visible"
      onClick={(e) => {
        const at = e.target as Element;
        if (at.closest('[data-spot]') !== null) return;
        const tile = at.closest('[data-hex]')?.getAttribute('data-hex') ?? null;
        // The spots are small on a big board: a tap close to one means it, unless it is on the number of a tile.
        const aboutTile = targets.some((x) => x.kind === 'hex');
        const roads =
          onRoad === undefined || aboutTile
            ? []
            : Object.keys({ ...view.pieces.roads, ...view.pieces.ships });
        const { spot, road } = meantBy(e, targets, roads, aboutTile ? null : tile, turned);
        if (road !== null) onRoad?.(road);
        else onPick(spot, spot === null ? tile : null);
      }}
    >
      <g className="shallows" aria-hidden="true">
        {hexIds.map((h) => (
          <polygon key={h} points={toPoints(corners(h))} />
        ))}
      </g>
      <g className="shore" aria-hidden="true">
        {hexIds.map((h) => (
          <polygon key={h} points={toPoints(corners(h))} />
        ))}
      </g>
      {alarm
        ? coastlines(hexIds).map((line, i) => (
            <CoastLight key={i} line={closedPath(line.map((p) => turn(p, turned)))} />
          ))
        : null}
      {tiles.map((h) => {
        const cell = view.board.hexes[h];
        if (cell === undefined) return null;
        return (
          <g key={h} data-hex={h}>
            <Picture href={terrainPicture(cell.terrain, turned)} at={centre(h)} box={TERRAIN_BOX} />
            <polygon points={toPoints(corners(h))} fill="transparent" />
          </g>
        );
      })}
      {/* The clouds over land that has just been found, on their way up. */}
      {tiles
        .filter((h) => found.has(h))
        .map((h) => (
          <g key={`fog ${h}`} className="fog-lift" aria-hidden="true" data-testid="fog-lift">
            <Picture href={terrainPicture('unknown', turned)} at={centre(h)} box={TERRAIN_BOX} />
          </g>
        ))}

      <g pointerEvents="none">
        {hexIds.map((h) => {
          const cell = view.board.hexes[h];
          const token = cell?.tokenHidden === true ? '?' : (cell?.token ?? null);
          const c = centre(h);
          return token === null ? null : (
            <NumberToken
              key={h}
              value={token}
              x={c.x}
              y={c.y}
              size={HEX_SIZE}
              robbed={h === robberHex}
            />
          );
        })}
      </g>

      {view.board.harbours.map((hb, i) => {
        const spot = spots[i];
        if (spot === undefined) return null;
        return (
          <g key={hb.edge} data-testid="harbour">
            <title>{harbourName(view, hb.kind)}</title>
            <Picture href={harbourPicture(spot.angle)} at={spot.dock} box={HARBOUR_BOX} />
            <HarbourSign
              at={spot.sign}
              kind={hb.kind}
              rate={t('trade.rate', { rate: harbourRate(view, hb.kind) })}
            />
          </g>
        );
      })}

      <FlatDim holes={payingTiles(lit).map(corners)} />

      {/* Under the pieces, so that a house on the corner of a lit tile stays in sight. */}
      {lit.map((tile) => (
        <LitHex key={tile.id} tile={tile} points={toPoints(corners(tile.id))} />
      ))}

      <FlatRoute
        route={route}
        unit={HEX_SIZE}
        at={(p) => turn({ x: p.x * HEX_SIZE, y: p.y * HEX_SIZE }, turned)}
      />

      {Object.entries(view.pieces.ships ?? {}).map(([edge, seat]) => {
        const [a, b] = ends(edge);
        return (
          <g key={edge} pointerEvents="none" data-testid="ship" data-seat={seatOf(seat)}>
            <RoadShape from={a} to={b} seat={seatOf(seat)} />
          </g>
        );
      })}

      {Object.entries(view.pieces.roads).map(([edge, seat]) => {
        const [a, b] = ends(edge);
        const isNew = placed.has(edge);
        return (
          <g key={edge} pointerEvents="none">
            {isNew ? <Dust x={(a.x + b.x) / 2} y={(a.y + b.y) / 2} /> : null}
            <g data-testid="road" data-seat={seatOf(seat)} className={isNew ? 'plop' : undefined}>
              <RoadShape from={a} to={b} seat={seatOf(seat)} />
            </g>
          </g>
        );
      })}

      {buildings.map(([id, b]) => {
        const p = vertex(id);
        const isNew = placed.has(id);
        const Shape = b.kind === 'city' ? CityShape : HouseShape;
        return (
          <g key={`${id}-${b.kind}`} pointerEvents="none">
            {isNew ? <Dust x={p.x} y={p.y} /> : null}
            <g
              data-testid={b.kind}
              data-seat={seatOf(b.seat)}
              className={isNew ? 'plop' : undefined}
              // The city that is being looked at takes the place of the house under it.
              visibility={id === upgraded ? 'hidden' : undefined}
            >
              <Shape at={p} seat={seatOf(b.seat)} />
            </g>
          </g>
        );
      })}

      <g data-testid="robber" pointerEvents="none">
        <title>{t('board.robber')}</title>
        {(() => {
          if (robberHex === null) return null;
          const c = centre(robberHex);
          const cell = view.board.hexes[robberHex];
          const numbered = cell?.tokenHidden === true || (cell?.token ?? null) !== null;
          const foot = { x: c.x, y: numbered ? c.y - ROBBER_BACK : c.y };
          return (
            <g key={robberHex} data-robber={robberHex} data-held={lifted !== null}>
              {robberFell ? <Dust x={foot.x} y={foot.y} /> : null}
              <ellipse cx={foot.x + 1.5} cy={foot.y + 1} rx="9" ry="4" fillOpacity="0.3" />
              <g className={lifted !== null ? 'robber-held' : robberFell ? 'plop' : undefined}>
                <Picture href={robberPicture()} at={foot} box={ROBBER_BOX} />
              </g>
            </g>
          );
        })()}
      </g>

      {targets.map((target) => {
        const pick = () => {
          onPick(target, null);
        };
        const picked = target.id === chosen?.id;
        const common = {
          role: 'button',
          tabIndex: 0,
          'data-spot': target.id,
          'data-piece': target.piece,
          'data-chosen': picked,
          'data-testid': `target-${target.kind}`,
          'aria-label': target.label,
          className: `spot spot-${target.kind}`,
          onClick: pick,
          onKeyDown: (e: KeyboardEvent) => {
            if (e.key === 'Enter' || e.key === ' ') pick();
          },
        };
        if (target.kind === 'hex') {
          const c = centre(target.id);
          return (
            <polygon
              key={target.id}
              {...common}
              points={toPoints(
                corners(target.id).map((p) => ({
                  x: c.x + (p.x - c.x) * 0.9,
                  y: c.y + (p.y - c.y) * 0.9,
                })),
              )}
            />
          );
        }
        if (target.kind === 'vertex') {
          const p = vertex(target.id);
          const city = target.piece === 'city';
          const r = city ? 11 : 7;
          return (
            <g key={target.id} {...common}>
              <circle cx={p.x} cy={p.y} r="11" fill="transparent" />
              {picked ? (
                <>
                  <circle cx={p.x} cy={p.y - 6} r={city ? 27 : 21} fill="url(#spot-glow)" />
                  <ellipse cx={p.x} cy={p.y + 2} rx={city ? 17 : 12} ry="8" className="spot-ring" />
                  <g className="spot-ghost">
                    {city ? <CityShape at={p} seat={mine} /> : <HouseShape at={p} seat={mine} />}
                  </g>
                </>
              ) : (
                <>
                  <circle cx={p.x} cy={p.y} r={r + 1} className="spot-rim" />
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r={r}
                    className={city ? 'spot-mark spot-city' : 'spot-mark'}
                  />
                </>
              )}
            </g>
          );
        }
        const [a, b] = ends(target.id);
        // Short of the corners, which may be spots of their own.
        const part = (k: number) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
        const [from, to] = [part(0.24), part(0.76)];
        const line = { x1: from.x, y1: from.y, x2: to.x, y2: to.y };
        return (
          <g key={target.id} {...common}>
            <line {...line} stroke="transparent" strokeWidth="14" />
            {picked ? (
              <>
                <line {...line} className="spot-halo" />
                <g className="spot-ghost">
                  <RoadShape from={a} to={b} seat={mine} />
                </g>
              </>
            ) : (
              <>
                <line {...line} className="spot-bar-rim" />
                <line {...line} className="spot-bar" />
              </>
            )}
          </g>
        );
      })}
      <defs>
        <radialGradient id="spot-glow">
          <stop offset="45%" stopColor="#ffe583" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#ffe583" stopOpacity="0" />
        </radialGradient>
      </defs>
    </svg>
  );
}
