import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { BoardScene } from '@/board3d';
import { t } from '@/i18n';
import type { BoardProps } from '../board/board-props';
import { besideSigns, isMap, robberAt, seaOf, spacesOf, useNewShips } from '../board/sea';
import { usePaints } from '../board/seat-paints';
import {
  closedPath,
  coastlines,
  hexPoint,
  hexPolygonCorners,
  parseHex,
  vertexPoint,
} from './board-geometry';
import { controls, buyCorner } from './board-controls';
import { boardData, piecesOf, previewPiece, shipAt, standsOn } from './board-data';
import { LitHex } from './LitHex';
import { ResetView } from './ResetView';
import { CoastLight } from './SevenAlarm';
import { roadMeant } from './road-tap';
import { RouteOver, moveRoute, shipBends } from './RouteGlow';
import {
  nearestSpot,
  sameSpot,
  tileAt,
  type AnyTarget,
  type ClassicPiece,
  type TargetPiece,
} from './targets';
import { SceneDim, moveDim, payingTiles } from './TileDim';
import { CLOSE, TINY } from './tiny-tiles';
import { usePlaced } from './use-placed';
import { watchContext } from './watch-context';

interface Board3DProps<P extends TargetPiece> extends BoardProps<P> {
  /** Height taken at the bottom of an upright screen: the board is framed anew when it changes. Null sideways. */
  room?: number | null;
  /** The picture cannot be drawn here: no WebGL, a failed download or a lost graphics context. */
  onFail: () => void;
}

const NO_ROUTE: readonly string[] = [];
/** Tiles of the standard island. */
const STANDARD_TILES = 19;
/** A finger covers about this much (CSS pixels). */
const REACH = 44;
/** Moving further than this turns a tap into a drag. */
const SLIP = 10;

/** Where the ends of a spot are on the screen. Those of ships and the pirate lie on the water. */
const endsOn = (scene: BoardScene, { piece, ends }: AnyTarget) =>
  ends.map((p) =>
    piece === 'ship' || piece === 'pirate' ? scene.projectSea(p.x, p.y) : scene.project(p.x, p.y),
  );

/**
 * The 3D board. three.js draws the island; the spots that can be tapped are ordinary buttons kept in place over
 * it, so they work with a keyboard and a screen reader. A tap anywhere goes to the nearest spot, and a drag or a
 * pinch moves the camera instead.
 */
export function Board3D<P extends TargetPiece = ClassicPiece>({
  view,
  targets,
  chosen,
  held = null,
  heldPirate = null,
  carried = null,
  lit,
  alarm,
  room = null,
  onPick,
  route = NO_ROUTE,
  onRoad,
  onFail,
}: Board3DProps<P>) {
  const surface = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const tiles = useRef<SVGGElement>(null);
  const holes = useRef<SVGGElement>(null);
  const coast = useRef<SVGGElement>(null);
  const pirateHole = useRef<SVGCircleElement>(null);
  const glow = useRef<SVGGElement>(null);
  const dim = useRef<SVGGElement>(null);
  const sceneRef = useRef<BoardScene | null>(null);
  const [ready, setReady] = useState(false);
  const [moved, setMoved] = useState(false);
  const land = Object.keys(view.board.hexes).join(' ');
  const drawn = isMap(view);
  const shores = useMemo(() => coastlines(land.split(' '), 1), [land]);
  const paints = usePaints();
  const bends = useMemo(() => shipBends(view, route), [view, route]);
  const liftedPirate = chosen?.piece === 'pirate' ? chosen.id : heldPirate;
  const pirateHex = liftedPirate ?? view.pirateHex ?? null;
  const pirate = pirateHex === null ? null : { hex: pirateHex, held: liftedPirate !== null };
  const latest = useRef({ view, paints, targets, shores, route, bends, pirate, onFail });
  useLayoutEffect(() => {
    latest.current = { view, paints, targets, shores, route, bends, pirate, onFail };
  });

  /** Moves the buttons and the outlines to where their spots are on the screen now. */
  const place = useRef(() => {
    const scene = sceneRef.current;
    if (scene === null || layer.current === null) return;
    const unit = scene.tileSize();
    const buttons = layer.current.children;
    latest.current.targets.forEach((target, i) => {
      const el = buttons[i];
      if (!(el instanceof HTMLElement)) return;
      const [a, b] = endsOn(scene, target);
      if (a === undefined) return;
      const at = b === undefined ? a : { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const turn = b === undefined ? 0 : Math.atan2(b.y - a.y, b.x - a.x);
      const long = b === undefined ? 0 : Math.hypot(b.x - a.x, b.y - a.y);
      const [w, h] =
        target.kind === 'vertex'
          ? [unit * 0.5, unit * 0.5]
          : target.kind === 'edge'
            ? [long * 0.62, unit * 0.27]
            : [unit * 1.25, unit * 1.05];
      el.style.width = `${w}px`;
      el.style.height = `${h}px`;
      el.style.transform = `translate(${at.x - w / 2}px, ${at.y - h / 2}px) rotate(${turn}rad)`;
    });
    for (const tile of tiles.current?.children ?? []) {
      const id = tile.getAttribute('data-lit') ?? '';
      const dry = latest.current.view.board.hexes[id] !== undefined;
      const points = hexPolygonCorners(id, 1)
        .map((p) => (dry ? scene.project(p.x, p.y) : scene.projectSea(p.x, p.y)))
        .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
        .join(' ');
      for (const shape of tile.children) shape.setAttribute('points', points);
    }
    [...(coast.current?.children ?? [])].forEach((island, i) => {
      const line = closedPath((latest.current.shores[i] ?? []).map((p) => scene.project(p.x, p.y)));
      for (const path of island.children) path.setAttribute('d', line);
    });
    moveRoute(
      glow.current,
      latest.current.route,
      unit,
      (p) => (p.sea === true ? scene.projectSea(p.x, p.y) : scene.project(p.x, p.y)),
      latest.current.bends,
    );
    if (dim.current !== null) moveDim(dim.current, (x, y) => scene.project(x, y));
    const { pirate } = latest.current;
    if (pirate !== null && pirateHole.current !== null) {
      const [middle, aside] = [
        hexPoint(pirate.hex, 1),
        besideSigns(latest.current.view, pirate.hex),
      ];
      const at = scene.projectSea(middle.x + aside.x, middle.y + aside.y);
      const up = pirate.held ? 0.55 : 0.28;
      pirateHole.current.setAttribute('cx', at.x.toFixed(1));
      pirateHole.current.setAttribute('cy', (at.y - unit * up).toFixed(1));
    }
    pirateHole.current?.setAttribute('r', pirate === null ? '0' : (unit * 0.5).toFixed(1));
    const atBuildings = [holes, dim, glow].flatMap((layer) => [
      ...(layer.current?.querySelectorAll('circle') ?? []),
    ]);
    for (const hole of atBuildings) {
      const { x, y } = vertexPoint(hole.getAttribute('data-at') ?? '', 1);
      const at = scene.project(x, y);
      hole.setAttribute('cx', at.x.toFixed(1));
      hole.setAttribute('cy', (at.y - unit * 0.12).toFixed(1)); // a house stands up from its corner
      hole.setAttribute('r', (unit * 0.3).toFixed(1));
    }
  });

  useEffect(() => {
    const host = surface.current;
    if (host === null) return;
    const canvas = document.createElement('canvas');
    host.prepend(canvas);
    let scene: BoardScene | null = null;
    let over = false;
    const stopped = () => over;
    const fail = () => {
      if (!stopped()) latest.current.onFail();
    };
    const unwatch = watchContext(canvas, fail);
    const observer = new ResizeObserver(() => sceneRef.current?.resize());

    const build = async () => {
      const { BoardScene, bundledModel } = await import('@/board3d');
      if (stopped()) return;
      scene = new BoardScene(canvas, { background: null, surface: host });
      const made = scene;
      made.cameraRig.mayTurn = isMap(latest.current.view);
      const big = spacesOf(latest.current.view).length > STANDARD_TILES;
      made.obstacles = () => [...controls(host), ...(big ? buyCorner(host) : [])];
      made.onDraw = () => {
        place.current();
      };
      made.cameraRig.onMoved = () => {
        setMoved(true);
      };
      await Promise.all([
        made.setBoard(boardData(latest.current.view, latest.current.paints), bundledModel),
        document.fonts.ready,
      ]);
      if (stopped()) return;
      sceneRef.current = made;
      made.start();
      observer.observe(host);
      setReady(true);
    };
    build().catch(fail);

    return () => {
      over = true;
      observer.disconnect();
      unwatch();
      sceneRef.current = null;
      scene?.dispose();
      canvas.remove();
    };
  }, []);

  // Every update carries a new object; redraw only when something on the board changed.
  const upgraded = chosen?.piece === 'city' ? chosen.id : null;
  const pieces = useMemo(
    () => JSON.stringify(piecesOf(view, paints, upgraded, carried)),
    [view, paints, upgraded, carried],
  );
  // Only fog changes the land during a game.
  const ground = useMemo(() => JSON.stringify(boardData(view).tiles), [view]);
  const shownGround = useRef(ground);
  useEffect(() => {
    if (!ready || shownGround.current === ground) return;
    shownGround.current = ground;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    sceneRef.current?.setTiles(JSON.parse(ground) as ReturnType<typeof boardData>['tiles'], calm);
  }, [ready, ground]);
  const preview = chosen === null ? 'null' : JSON.stringify(previewPiece(view, paints, chosen));
  const placed = usePlaced(view.pieces);
  const launched = useNewShips(view.pieces.ships);
  const dropped = useRef({ placed, launched });
  useEffect(() => {
    if (!ready) return;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const last = dropped.current;
    const houses = placed === last.placed || calm ? [] : [...placed];
    const ships = launched === last.launched || calm ? [] : [...launched];
    dropped.current = { placed, launched };
    const all = JSON.parse(pieces) as ReturnType<typeof piecesOf>;
    sceneRef.current?.setPieces(
      all,
      all.filter((p) => (p.kind === 'ship' ? ships : houses).some((id) => standsOn(p, id))),
    );
  }, [ready, pieces, placed, launched]);
  // The ship in the hand: lifted where it lay, and faint there once another place has been chosen for it.
  const moving = chosen?.piece === 'ship' && chosen.take !== true;
  const inHand = JSON.stringify(shipAt(view, paints, carried));
  useEffect(() => {
    if (ready)
      sceneRef.current?.setCarried(JSON.parse(inHand) as ReturnType<typeof shipAt>, moving);
  }, [ready, inHand, moving]);
  useEffect(() => {
    if (ready) sceneRef.current?.setPreview(JSON.parse(preview) as ReturnType<typeof previewPiece>);
  }, [ready, preview]);
  // A tile that has been tapped for the robber shows it there at once; a cross puts it back.
  const lifted = chosen?.piece === 'robber' ? chosen.id : held;
  const robberHex = lifted ?? robberAt(view);
  const stood = useRef(robberAt(view));
  useEffect(() => {
    if (!ready || robberHex === null) return;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const put = lifted === null && stood.current !== robberHex;
    if (lifted === null) stood.current = robberHex;
    const how = lifted !== null ? 'held' : put && !calm ? 'dropped' : 'stands';
    void sceneRef.current?.setRobber(parseHex(robberHex), how);
  }, [ready, robberHex, lifted]);
  const sailed = useRef(view.pirateHex ?? null);
  useEffect(() => {
    if (!ready) return;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const put = liftedPirate === null && sailed.current !== pirateHex;
    if (liftedPirate === null) sailed.current = pirateHex;
    const how = liftedPirate !== null ? 'held' : put && !calm ? 'dropped' : 'stands';
    void sceneRef.current?.setPirate(parseHex(pirateHex ?? ''), how);
  }, [ready, pirateHex, liftedPirate]);
  useLayoutEffect(() => {
    place.current();
  }, [ready, targets, lit, alarm, route, pirateHex]);

  useEffect(() => {
    if (ready && room !== null) sceneRef.current?.reframe();
  }, [ready, room]);

  const press = useRef({ x: 0, y: 0, fingers: 0, dragged: false });
  const ways = [...Object.keys(view.pieces.roads), ...Object.keys(view.pieces.ships ?? {})];
  const kinds = Object.values(view.pieces.buildings).map((b) => b.kind);
  return (
    <>
      <div
        ref={surface}
        role="group"
        aria-label={t('board.diagramLabel', { n: Object.keys(view.board.hexes).length })}
        data-testid="board"
        data-renderer="3d"
        data-ready={ready}
        data-roads={Object.keys(view.pieces.roads).length}
        data-settlements={kinds.filter((k) => k === 'settlement').length}
        data-cities={kinds.filter((k) => k === 'city').length}
        data-robber={view.robberHex}
        data-ships={view.pieces.ships && Object.keys(view.pieces.ships).length}
        data-pirate={view.pirateHex}
        data-carried={carried}
        data-held={held}
        data-fog={Object.values(view.board.hexes).filter((h) => h.terrain === 'unknown').length}
        className="board-surface"
        onPointerDownCapture={(e) => {
          const p = press.current;
          p.fingers = e.isPrimary ? 1 : p.fingers + 1;
          if (e.isPrimary) press.current = { ...p, x: e.clientX, y: e.clientY, dragged: false };
          else p.dragged = true;
        }}
        onPointerMoveCapture={(e) => {
          const p = press.current;
          if (e.isPrimary && Math.hypot(e.clientX - p.x, e.clientY - p.y) > SLIP) p.dragged = true;
        }}
        onClick={(e) => {
          const scene = sceneRef.current;
          if (scene === null) return;
          if (e.detail === 0) {
            // Keyboard or screen reader: the button itself was chosen.
            const button = (e.target as Element).closest('[data-id]');
            const pressed = targets.find(
              ({ id, piece }) =>
                id === button?.getAttribute('data-id') &&
                piece === button.getAttribute('data-piece'),
            );
            if (pressed !== undefined) onPick(pressed, null);
            return;
          }
          if (press.current.dragged) return;
          const box = e.currentTarget.getBoundingClientRect();
          const spots = targets.map((target) => ({
            target,
            ends: endsOn(scene, target),
          }));
          const tap = { x: e.clientX - box.left, y: e.clientY - box.top };
          const tiles = Object.keys(view.board.hexes).map((id) => {
            const p = hexPoint(id, 1);
            return { id, at: scene.project(p.x, p.y) };
          });
          const tile = tileAt(tap, tiles, scene.tileSize());
          const water = seaOf(view).map((id) => {
            const p = hexPoint(id, 1);
            return { id, at: scene.projectSea(p.x, p.y) };
          });
          if (room !== null && drawn && scene.tileSize() < TINY) {
            const near = nearestSpot(tap, spots, REACH)?.target.ends[0];
            const space = tile ?? tileAt(tap, water, scene.tileSize());
            const centre = space === null ? near : hexPoint(space.id, 1);
            if (centre !== undefined) scene.flyTo({ x: centre.x, z: centre.y }, CLOSE);
            return;
          }
          // On the number itself a tap asks about the tile, unless the tiles are what can be chosen.
          const aboutTile = tile?.onNumber === true && !targets.some((x) => x.kind === 'hex');
          const roads =
            onRoad === undefined || aboutTile || targets.some((x) => x.kind === 'hex') ? [] : ways;
          const road = roadMeant(tap, roads, targets, {
            unit: scene.tileSize(),
            pixels: scene.tileSize(),
            at: (p) => scene.project(p.x, p.y),
          });
          if (road !== null) {
            onRoad?.(road);
            return;
          }
          const spot = aboutTile ? null : nearestSpot(tap, spots, REACH);
          onPick(spot?.target ?? null, spot === null ? (tile?.id ?? null) : null);
        }}
      >
        <svg className="lit-tiles" aria-hidden="true">
          {/* The outlines lie over the picture, so they are cut out where a house or city stands. */}
          <mask id="lit-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%">
            <rect width="100%" height="100%" fill="white" />
            <g ref={holes} fill="black">
              {lit.length === 0
                ? null
                : Object.keys(view.pieces.buildings).map((id) => <circle key={id} data-at={id} />)}
            </g>
            <circle ref={pirateHole} r="0" fill="black" />
          </mask>
          <g ref={dim}>
            {ready ? (
              <SceneDim tiles={payingTiles(lit)} buildings={Object.keys(view.pieces.buildings)} />
            ) : null}
          </g>
          <g ref={coast}>{ready && alarm ? shores.map((_, i) => <CoastLight key={i} />) : null}</g>
          <g ref={tiles} mask="url(#lit-mask)">
            {ready ? lit.map((tile) => <LitHex key={tile.id} tile={tile} />) : null}
          </g>
          <g ref={glow}>
            {ready ? <RouteOver route={route} houses={Object.keys(view.pieces.buildings)} /> : null}
          </g>
        </svg>
        <div ref={layer} hidden={!ready}>
          {targets.map((target) => (
            <button
              key={`${target.piece} ${target.id}`}
              type="button"
              data-id={target.id}
              data-testid={`target-${target.kind}`}
              data-piece={target.piece}
              data-chosen={sameSpot(target, chosen)}
              aria-label={target.label}
              className={`target target-${target.kind}`}
            />
          ))}
        </div>
      </div>
      {ready ? null : (
        <p role="status" className="sr-only">
          {t('board.loading')}
        </p>
      )}
      {moved ? (
        <ResetView
          onReset={() => {
            sceneRef.current?.resetCamera(room !== null);
            setMoved(false);
          }}
        />
      ) : null}
    </>
  );
}
