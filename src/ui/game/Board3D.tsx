import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { BoardScene } from '@/board3d';
import type { GameView } from '@/engine';
import { t } from '@/i18n';
import {
  closedPath,
  coastline,
  hexPoint,
  hexPolygonCorners,
  parseHex,
  vertexPoint,
} from './board-geometry';
import { controls } from './board-controls';
import { boardData, piecesOf, previewPiece, spotOf } from './board-data';
import { LitHex, type LitTile } from './LitHex';
import { ResetView } from './ResetView';
import { CoastLight } from './SevenAlarm';
import { nearestSpot, tileAt, type Target } from './targets';
import { usePlaced } from './use-placed';

interface Board3DProps {
  view: GameView;
  targets: readonly Target[];
  /** The spot whose piece is shown as a preview. */
  chosen: Target | null;
  /** Tiles to outline. */
  lit: readonly LitTile[];
  /** A 7 has been rolled: light runs around the island. */
  alarm: boolean;
  /** The spot that was tapped, or else the tile. Both are null for a tap on the sea. */
  onPick: (target: Target | null, tile: string | null) => void;
  /** The picture cannot be drawn here: no WebGL, a failed download or a lost graphics context. */
  onFail: () => void;
}

/** A finger covers about this much (CSS pixels). */
const REACH = 44;
/** Moving further than this turns a tap into a drag. */
const SLIP = 10;
/** How long to wait for the browser to give a lost graphics context back. */
const RESTORE_MS = 4000;

/**
 * The 3D board. three.js draws the island; the spots that can be tapped are ordinary buttons kept in place over
 * it, so they work with a keyboard and a screen reader. A tap anywhere goes to the nearest spot, and a drag or a
 * pinch moves the camera instead.
 */
export function Board3D({ view, targets, chosen, lit, alarm, onPick, onFail }: Board3DProps) {
  const surface = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const tiles = useRef<SVGGElement>(null);
  const holes = useRef<SVGGElement>(null);
  const coast = useRef<SVGGElement>(null);
  const sceneRef = useRef<BoardScene | null>(null);
  const [ready, setReady] = useState(false);
  const [moved, setMoved] = useState(false);
  const latest = useRef({ view, targets, onFail });
  useLayoutEffect(() => {
    latest.current = { view, targets, onFail };
  });

  /** Moves the buttons and the outlines to where their spots are on the screen now. */
  const place = useRef(() => {
    const scene = sceneRef.current;
    if (scene === null || layer.current === null) return;
    const [o, e] = [scene.project(0, 0), scene.project(1, 0)];
    const unit = Math.hypot(e.x - o.x, e.y - o.y);
    const buttons = layer.current.children;
    latest.current.targets.forEach((target, i) => {
      const el = buttons[i];
      if (!(el instanceof HTMLElement)) return;
      const [a, b] = target.ends.map((p) => scene.project(p.x, p.y));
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
      const points = hexPolygonCorners(tile.getAttribute('data-lit') ?? '', 1)
        .map((p) => scene.project(p.x, p.y))
        .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
        .join(' ');
      for (const shape of tile.children) shape.setAttribute('points', points);
    }
    const paths = coast.current?.querySelectorAll('path') ?? [];
    if (paths.length > 0) {
      const shore = coastline(Object.keys(latest.current.view.board.hexes), 1);
      const line = closedPath(shore.map((p) => scene.project(p.x, p.y)));
      for (const path of paths) path.setAttribute('d', line);
    }
    for (const hole of holes.current?.children ?? []) {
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
    let timer = 0;
    const fail = () => {
      if (!stopped()) latest.current.onFail();
    };
    const onLost = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        // Browsers take the context away from a hidden page and give it back later: keep waiting then.
        if (document.visibilityState === 'hidden') onLost();
        else fail();
      }, RESTORE_MS);
    };
    const onRestored = () => {
      window.clearTimeout(timer);
    };
    canvas.addEventListener('webglcontextlost', onLost);
    canvas.addEventListener('webglcontextrestored', onRestored);
    const observer = new ResizeObserver(() => sceneRef.current?.resize());

    const build = async () => {
      const { BoardScene, bundledModel } = await import('@/board3d');
      if (stopped()) return;
      scene = new BoardScene(canvas, { background: null, surface: host });
      const made = scene;
      made.obstacles = () => controls(host);
      made.onDraw = () => {
        place.current();
      };
      made.cameraRig.onMoved = () => {
        setMoved(true);
      };
      await Promise.all([
        made.setBoard(boardData(latest.current.view), bundledModel),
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
      window.clearTimeout(timer);
      observer.disconnect();
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      sceneRef.current = null;
      scene?.dispose();
      canvas.remove();
    };
  }, []);

  // Every update carries a new object; redraw only when something on the board changed.
  const upgraded = chosen?.piece === 'city' ? chosen.id : null;
  const pieces = useMemo(() => JSON.stringify(piecesOf(view, upgraded)), [view, upgraded]);
  const preview = chosen === null ? 'null' : JSON.stringify(previewPiece(view, chosen));
  const placed = usePlaced(view.pieces.buildings);
  const dropped = useRef(placed);
  useEffect(() => {
    if (!ready) return;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fresh = placed === dropped.current || calm ? [] : [...placed].map(spotOf);
    dropped.current = placed;
    const all = JSON.parse(pieces) as ReturnType<typeof piecesOf>;
    const isFresh = (p: (typeof all)[number]) =>
      p.kind !== 'road' &&
      fresh.some((f) => f.corner === p.corner && f.hex.q === p.hex.q && f.hex.r === p.hex.r);
    sceneRef.current?.setPieces(all, all.filter(isFresh));
  }, [ready, pieces, placed]);
  useEffect(() => {
    if (ready) sceneRef.current?.setPreview(JSON.parse(preview) as ReturnType<typeof previewPiece>);
  }, [ready, preview]);
  // A tile that has been tapped for the robber shows it there at once; a cross puts it back.
  const robberHex = chosen?.piece === 'robber' ? chosen.id : view.robberHex;
  useEffect(() => {
    if (ready) void sceneRef.current?.setRobber(parseHex(robberHex));
  }, [ready, robberHex]);
  useLayoutEffect(() => {
    place.current();
  }, [ready, targets, lit, alarm]);

  const press = useRef({ x: 0, y: 0, fingers: 0, dragged: false });
  const kinds = Object.values(view.pieces.buildings).map((b) => b.kind);
  return (
    <>
      <div
        ref={surface}
        role="group"
        aria-label={t('board.diagramLabel')}
        data-testid="board"
        data-renderer="3d"
        data-ready={ready}
        data-roads={Object.keys(view.pieces.roads).length}
        data-settlements={kinds.filter((k) => k === 'settlement').length}
        data-cities={kinds.filter((k) => k === 'city').length}
        data-robber={view.robberHex}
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
            const id = (e.target as Element).closest('[data-id]')?.getAttribute('data-id');
            const pressed = targets.find((target) => target.id === id);
            if (pressed !== undefined) onPick(pressed, null);
            return;
          }
          if (press.current.dragged) return;
          const box = e.currentTarget.getBoundingClientRect();
          const spots = targets.map((target) => ({
            target,
            ends: target.ends.map((p) => scene.project(p.x, p.y)),
          }));
          const tap = { x: e.clientX - box.left, y: e.clientY - box.top };
          const [o, one] = [scene.project(0, 0), scene.project(1, 0)];
          const tiles = Object.keys(view.board.hexes).map((id) => {
            const p = hexPoint(id, 1);
            return { id, at: scene.project(p.x, p.y) };
          });
          const tile = tileAt(tap, tiles, Math.hypot(one.x - o.x, one.y - o.y));
          // On the number itself a tap asks about the tile, unless the tiles are what can be chosen.
          const aboutTile = tile?.onNumber === true && !targets.some((x) => x.kind === 'hex');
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
          </mask>
          <g ref={coast}>{ready && alarm ? <CoastLight /> : null}</g>
          <g ref={tiles} mask="url(#lit-mask)">
            {ready ? lit.map((tile) => <LitHex key={tile.id} tile={tile} />) : null}
          </g>
        </svg>
        <div ref={layer} hidden={!ready}>
          {targets.map((target) => (
            <button
              key={target.id}
              type="button"
              data-id={target.id}
              data-testid={`target-${target.kind}`}
              data-piece={target.piece}
              data-chosen={target.id === chosen?.id}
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
            sceneRef.current?.resetCamera();
            setMoved(false);
          }}
        />
      ) : null}
    </>
  );
}
