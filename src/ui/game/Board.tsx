import type { KeyboardEvent, MouseEvent } from 'react';
import type { SeatId } from '@/engine';
import { t } from '@/i18n';
import type { BoardProps } from '../board/board-props';
import { HarbourSign } from '../board/HarbourSign';
import { NumberToken } from '../board/NumberToken';
import { ownerLook } from '../board/owner-look';
import { CityShape, HouseShape, RoadShape, ShipShape, type Look } from '../board/PieceShapes';
import {
  HARBOUR_BOX,
  PIRATE_BOX,
  ROBBER_BOX,
  TERRAIN_BOX,
  type PictureBox,
} from '../board/picture-boxes';
import { harbourPicture, piratePicture, robberPicture, terrainPicture } from '../board/pictures';
import { besideSigns, robberAt, seaOf, shipEnds, useNewShips } from '../board/sea';
import { SeaSpaces } from '../board/SeaSpaces';
import { usePaints } from '../board/seat-paints';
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
import { harbourName, harbourRate } from './format';
import { LitHex } from './LitHex';
import { CoastLight } from './SevenAlarm';
import { roadMeant } from './road-tap';
import { FlatRoute, shipBends } from './RouteGlow';
import {
  nearestSpot,
  sameSpot,
  tileAt,
  type ClassicPiece,
  type Target,
  type TargetPiece,
} from './targets';
import { FlatDim, payingTiles } from './TileDim';
import { useFound, useMoved, usePlaced } from './use-placed';

interface Props<P extends TargetPiece> extends BoardProps<P> {
  /** Shown a quarter turned, for a long map on an upright screen. */
  turned?: boolean;
}

/** A tap this close to a spot is meant for it, in CSS pixels. */
const REACH = 22;
/** How far the dust of a landing piece lies from it, and how far the robber stands behind the middle of a number. */
const PUFFS = 11;
const ROBBER_BACK = HEX_SIZE * 0.2;

/** What a tap beside the spots themselves is about: a spot, a road piece, or neither. */
function meantBy<P extends TargetPiece>(
  e: MouseEvent<SVGSVGElement>,
  targets: readonly Target<P>[],
  roads: readonly string[],
  tile: string | null,
  turned: boolean,
): { spot: Target<P> | null; road: string | null } {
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

const middle = ([a, b]: [Point, Point]): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const add = (a: Point, b: Point): Point => ({ x: a.x + b.x, y: a.y + b.y });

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

/** The pirate, on its space of the sea. It is lifted and put down like the robber. */
function Pirate({ hex, at, held, fell }: { hex: string; at: Point; held: boolean; fell: boolean }) {
  return (
    <g data-testid="pirate" data-pirate={hex} data-held={held} pointerEvents="none">
      {fell ? <Dust {...at} /> : null}
      {held ? <ellipse cx={at.x} cy={at.y} rx="19" ry="8" fillOpacity="0.25" /> : null}
      <g className={held ? 'robber-held' : fell ? 'plop' : undefined}>
        <Picture href={piratePicture()} at={at} box={PIRATE_BOX} />
      </g>
    </g>
  );
}

/** The flat board: used when the 3D one cannot be drawn, or when the player prefers it. */
export function Board<P extends TargetPiece = ClassicPiece>({
  view,
  targets,
  chosen,
  held = null,
  heldPirate = null,
  carried = null,
  lit,
  alarm,
  turned = false,
  onPick,
  route = [],
  onRoad,
}: Props<P>) {
  const paints = usePaints();
  const placed = usePlaced(view.pieces);
  const launched = useNewShips(view.pieces.ships);
  const hexIds = Object.keys(view.board.hexes).sort();
  const land = new Set(hexIds);
  const harbourEdges = view.board.harbours.map((h) => h.edge);
  const sea = seaOf(view);
  const box = boxOf(outline(hexIds, harbourEdges, turned, sea));
  /** A player's own colour comes from the style sheet; a neutral one is given along. */
  const lookOf = (id: SeatId): Look => {
    const { seat, paint, mark } = ownerLook(view, paints, id);
    return mark === null ? { seat } : { seat, paint, mark };
  };
  const mine = (target: Target<P>): Look =>
    lookOf(target.seat ?? (view.forSeat === 'public' ? view.turn.activeSeat : view.forSeat));
  const centre = (id: string) => turn(hexPoint(id), turned);
  const corners = (id: string) => hexPolygonCorners(id).map((p) => turn(p, turned));
  const vertex = (id: string) => turn(vertexPoint(id), turned);
  const ends = (id: string) => edgeEnds(id).map((p) => turn(p, turned)) as [Point, Point];
  const drawn = (p: Point): Point => turn({ x: p.x * HEX_SIZE, y: p.y * HEX_SIZE }, turned);
  const berth = (id: string) => shipEnds(view, id).map(drawn) as [Point, Point];
  // Back to front, so that trees and rocks stand in front of what lies behind them.
  const tiles = [...hexIds].sort((a, b) => centre(a).y - centre(b).y || centre(a).x - centre(b).x);
  const spots = harbourSpots(harbourEdges, land, turned);
  // Lifted while somebody is trying tiles, and let fall where it is put down.
  const lifted = chosen?.piece === 'robber' ? chosen.id : held;
  const robberHex = lifted ?? robberAt(view);
  const robberFell = useMoved(robberAt(view) ?? '') && lifted === null;
  const liftedPirate = chosen?.piece === 'pirate' ? chosen.id : heldPirate;
  const pirateHex = liftedPirate ?? view.pirateHex ?? null;
  const pirateFell = useMoved(view.pirateHex ?? '') && liftedPirate === null;
  const found = useFound(view.board);
  const upgraded = chosen?.piece === 'city' ? chosen.id : null;
  const ways = [...Object.keys(view.pieces.roads), ...Object.keys(view.pieces.ships ?? {})];
  const buildings = Object.entries(view.pieces.buildings).sort(
    ([a], [b]) => vertex(a).y - vertex(b).y,
  );
  const ships = Object.entries(view.pieces.ships ?? {}).sort(
    ([a], [b]) => middle(berth(a)).y - middle(berth(b)).y,
  );
  const moving = chosen?.piece === 'ship' && chosen.take !== true;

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
        const roads = onRoad === undefined || aboutTile ? [] : ways;
        const { spot, road } = meantBy(e, targets, roads, aboutTile ? null : tile, turned);
        if (road !== null) onRoad?.(road);
        else onPick(spot, spot === null ? tile : null);
      }}
    >
      <SeaSpaces spaces={sea.map(corners)} />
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

      <FlatRoute route={route} unit={HEX_SIZE} at={drawn} bends={shipBends(view, route)} />

      {ships.map(([edge, seat]) => {
        const [a, b] = berth(edge);
        const isNew = launched.has(edge) && edge !== carried;
        const look = lookOf(seat);
        return (
          <g
            key={edge}
            pointerEvents="none"
            opacity={edge === carried && moving ? 0.4 : undefined}
            data-carried={edge === carried}
          >
            {isNew ? <Dust {...middle([a, b])} /> : null}
            <g
              data-testid="ship"
              data-seat={look.seat}
              className={
                edge === carried ? (moving ? undefined : 'robber-held') : isNew ? 'plop' : undefined
              }
            >
              <ShipShape from={a} to={b} {...look} />
            </g>
          </g>
        );
      })}

      {Object.entries(view.pieces.roads).map(([edge, seat]) => {
        const [a, b] = ends(edge);
        const isNew = placed.has(edge);
        return (
          <g key={edge} pointerEvents="none">
            {isNew ? <Dust x={(a.x + b.x) / 2} y={(a.y + b.y) / 2} /> : null}
            <g
              data-testid="road"
              data-seat={lookOf(seat).seat}
              className={isNew ? 'plop' : undefined}
            >
              <RoadShape from={a} to={b} {...lookOf(seat)} />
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
              data-seat={lookOf(b.seat).seat}
              className={isNew ? 'plop' : undefined}
              // The city that is being looked at takes the place of the house under it.
              visibility={id === upgraded ? 'hidden' : undefined}
            >
              <Shape at={p} {...lookOf(b.seat)} />
            </g>
          </g>
        );
      })}

      {robberHex === null ? null : (
        <g data-testid="robber" pointerEvents="none">
          <title>{t('board.robber')}</title>
          {(() => {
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
      )}

      {pirateHex === null ? null : (
        <Pirate
          key={pirateHex}
          hex={pirateHex}
          at={drawn(add(hexPoint(pirateHex, 1), besideSigns(view, pirateHex)))}
          held={liftedPirate !== null}
          fell={pirateFell}
        />
      )}

      {targets.map((target) => {
        const pick = () => {
          onPick(target, null);
        };
        const picked = sameSpot(target, chosen);
        const key = `${target.piece} ${target.id}`;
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
              key={key}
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
          const Shape = city ? CityShape : HouseShape;
          return (
            <g key={key} {...common}>
              <circle cx={p.x} cy={p.y} r="11" fill="transparent" />
              {picked ? (
                <>
                  <circle cx={p.x} cy={p.y - 6} r={city ? 27 : 21} fill="url(#spot-glow)" />
                  <ellipse cx={p.x} cy={p.y + 2} rx={city ? 17 : 12} ry="8" className="spot-ring" />
                  <g className="spot-ghost">
                    <Shape at={p} {...mine(target)} />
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
        const ship = target.piece === 'ship';
        const [a, b] = ship ? berth(target.id) : ends(target.id);
        // Short of the corners, which may be spots of their own.
        const part = (k: number) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
        const [from, to] = [part(0.24), part(0.76)];
        const line = { x1: from.x, y1: from.y, x2: to.x, y2: to.y };
        return (
          <g key={key} {...common}>
            <line {...line} stroke="transparent" strokeWidth="14" />
            {picked ? (
              <>
                <line {...line} className="spot-halo" />
                {target.take === true ? null : (
                  <g className="spot-ghost">
                    {ship ? (
                      <ShipShape from={a} to={b} {...mine(target)} />
                    ) : (
                      <RoadShape from={a} to={b} {...mine(target)} />
                    )}
                  </g>
                )}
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
