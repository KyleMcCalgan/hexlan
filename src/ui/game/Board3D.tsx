import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { BoardScene, ScreenRect } from '@/board3d';
import type { GameView } from '@/engine';
import { t } from '@/i18n';
import { Art } from '../art';
import { parseHex } from './board-geometry';
import { boardData, piecesOf } from './board-data';
import { nearestSpot, type Target } from './targets';

interface Board3DProps {
  view: GameView;
  targets: readonly Target[];
  onPick: (target: Target) => void;
  /** The picture cannot be drawn here: no WebGL, a failed download or a lost graphics context. */
  onFail: () => void;
}

/** A finger covers about this much (CSS pixels). */
const REACH = 44;
/** Moving further than this turns a tap into a drag. */
const SLIP = 10;
/** How long to wait for the browser to give a lost graphics context back. */
const RESTORE_MS = 4000;

/** Controls that the default view must not go under carry this attribute. */
function controls(surface: HTMLElement): ScreenRect[] {
  const origin = surface.getBoundingClientRect();
  return [...document.querySelectorAll('[data-board-avoid]')]
    .map((el) => el.getBoundingClientRect())
    .filter((r) => r.width > 0 && r.height > 0)
    .map((r) => ({
      left: r.left - origin.left,
      right: r.right - origin.left,
      top: r.top - origin.top,
      bottom: r.bottom - origin.top,
    }));
}

/**
 * The 3D board. three.js draws the island; the spots that can be tapped are ordinary buttons kept in place over
 * it, so they work with a keyboard and a screen reader. A tap anywhere goes to the nearest spot, and a drag or a
 * pinch moves the camera instead.
 */
export function Board3D({ view, targets, onPick, onFail }: Board3DProps) {
  const surface = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<BoardScene | null>(null);
  const [ready, setReady] = useState(false);
  const [moved, setMoved] = useState(false);
  const latest = useRef({ view, targets, onFail });
  useLayoutEffect(() => {
    latest.current = { view, targets, onFail };
  });

  /** Moves the buttons to where their spots are on the screen now. */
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
  const pieces = useMemo(() => JSON.stringify(piecesOf(view)), [view]);
  useEffect(() => {
    if (ready) sceneRef.current?.setPieces(JSON.parse(pieces) as ReturnType<typeof piecesOf>);
  }, [ready, pieces]);
  useEffect(() => {
    if (ready) void sceneRef.current?.setRobber(parseHex(view.robberHex));
  }, [ready, view.robberHex]);
  useLayoutEffect(() => {
    place.current();
  }, [ready, targets]);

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
            const chosen = targets.find((target) => target.id === id);
            if (chosen !== undefined) onPick(chosen);
            return;
          }
          if (press.current.dragged) return;
          const box = e.currentTarget.getBoundingClientRect();
          const spots = targets.map((target) => ({
            target,
            ends: target.ends.map((p) => scene.project(p.x, p.y)),
          }));
          const tap = { x: e.clientX - box.left, y: e.clientY - box.top };
          const hit = nearestSpot(tap, spots, REACH);
          if (hit !== null) onPick(hit.target);
        }}
      >
        <div ref={layer} hidden={!ready}>
          {targets.map((target) => (
            <button
              key={target.id}
              type="button"
              data-id={target.id}
              data-testid={`target-${target.kind}`}
              aria-label={target.label}
              className={`target ${target.kind === 'edge' ? 'rounded-lg' : 'rounded-full'} ${target.kind === 'hex' ? 'target-hex' : ''}`}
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
        <button
          type="button"
          aria-label={t('board.resetView')}
          className="btn absolute bottom-(--safe-b) left-[calc(var(--safe-l)+var(--rail)+8px)] rounded-full p-0"
          onClick={() => {
            sceneRef.current?.resetCamera();
            setMoved(false);
          }}
        >
          <Art name="recentre" size={24} />
        </button>
      ) : null}
    </>
  );
}
