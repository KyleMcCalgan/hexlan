import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
  type ReactNode,
} from 'react';
import type { GameView } from '@/engine';
import type { Point } from '../board/geometry';
import { buyCorner, controls } from './board-controls';
import {
  boardAt,
  frameFor,
  placeMeant,
  tilePixels,
  viewWith,
  wantsTurn,
  type Frame,
} from './flat-frame';
import { REST, follow, mostZoom, zoomAt, type FlatView, type Size } from './flat-view';
import { ResetView } from './ResetView';
import type { AnyTarget } from './targets';
import { CLOSE, TINY } from './tiny-tiles';

/** Moving further than this turns a tap into a drag. The same as on the 3D board. */
const SLIP = 10;
/** Tiles of the standard island; a bigger board keeps clear of the place of the button that buys a card. */
const STANDARD_TILES = 19;

/** How far the drawing inside `box` can be zoomed. */
function mostOf(box: HTMLElement | null, room: Size): number | undefined {
  const board = box?.querySelector('svg')?.viewBox.baseVal;
  return board === undefined ? undefined : mostZoom(board, room);
}

interface FlatSurfaceProps {
  view: GameView;
  targets: readonly AnyTarget[];
  /** Height taken at the bottom of an upright screen. Null sideways. The board is framed again when it changes. */
  room: number | null;
  children: (turned: boolean) => ReactNode;
}

/**
 * The whole screen behind the controls while the flat board is shown. The board stands as large as fits between the
 * controls. It moves like the 3D board: one finger or the mouse drags it, two fingers or the wheel zoom it.
 */
export function FlatSurface({ view: game, targets, room, children }: FlatSurfaceProps) {
  const surface = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [view, setView] = useState(REST);
  const [frame, setFrame] = useState<Frame | null>(null);
  const [motion, setMotion] = useState({ glide: false, flying: false });
  const [screen, setScreen] = useState('');
  const fingers = useRef(new Map<number, Point>());
  const press = useRef({ x: 0, y: 0, dragged: false });
  const land = Object.keys(game.board.hexes).join(' ');
  /** Decided once for each board, so that opening a sheet cannot turn it. */
  const quarter = useRef<{ land: string; value: boolean } | null>(null);
  const latest = useRef({ game, view, frame, room });
  useLayoutEffect(() => {
    latest.current = { game, view, frame, room };
  });

  const at = (e: { clientX: number; clientY: number }): Point => {
    const origin = box.current?.getBoundingClientRect();
    return { x: e.clientX - (origin?.left ?? 0), y: e.clientY - (origin?.top ?? 0) };
  };
  const size = () => ({
    width: box.current?.clientWidth ?? 1,
    height: box.current?.clientHeight ?? 1,
  });

  /** The default view for the screen and the controls as they are now. */
  const measure = useRef((): Frame | null => {
    const host = surface.current;
    if (host === null) return null;
    const { game: now, room: taken } = latest.current;
    const space = { width: host.clientWidth, height: host.clientHeight };
    const big = Object.keys(now.board.hexes).length > STANDARD_TILES;
    const obstacles = [...controls(host), ...(big ? buyCorner(host) : [])];
    const key = Object.keys(now.board.hexes).join(' ');
    if (taken !== null && quarter.current?.land !== key)
      quarter.current = { land: key, value: wantsTurn(now, space, obstacles) };
    return frameFor(now, taken !== null && quarter.current?.value === true, space, obstacles);
  });

  useEffect(() => {
    const host = surface.current;
    if (host === null) return;
    const observer = new ResizeObserver(() => {
      setScreen(`${host.clientWidth}x${host.clientHeight}`);
    });
    observer.observe(host);
    return () => {
      observer.disconnect();
    };
  }, []);

  // Another board starts from its default view.
  const [shownLand, setShownLand] = useState(land);
  if (shownLand !== land) {
    setShownLand(land);
    setView(REST);
  }

  useLayoutEffect(() => {
    const next = measure.current();
    const { frame: old, view: held } = latest.current;
    if (next === null) return;
    const sameScreen =
      old?.surface.width === next.surface.width && old.surface.height === next.surface.height;
    if (held === REST || old === null) {
      setFrame(next);
      setMotion({ glide: old !== null && sameScreen, flying: false });
    } else if (!sameScreen) {
      // The phone was turned: the same spot stays in the middle and the tiles keep their size.
      const middle = { x: old.surface.width / 2, y: old.surface.height / 2 };
      const to = { x: next.surface.width / 2, y: next.surface.height / 2 };
      setFrame(next);
      setView(viewWith(next, boardAt(old, held, middle), to, tilePixels(old, held)));
      setMotion({ glide: false, flying: false });
    }
  }, [land, room, screen]);

  const drag = (change: (v: FlatView) => FlatView) => {
    setMotion({ glide: false, flying: false });
    setView(change);
  };

  // React listens to the wheel passively, and then a pinch on a trackpad would zoom the page.
  useEffect(() => {
    const el = surface.current;
    if (el === null) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const point = at(e);
      const factor = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015));
      drag((v) => zoomAt(v, point, factor, size(), mostOf(box.current, size())));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', onWheel);
    };
  }, []);

  /** Upright, the first tap on tiny tiles of a drawn map only comes closer. True when it did. */
  const cameCloser = (e: { clientX: number; clientY: number }): boolean => {
    const host = surface.current;
    if (host === null || frame === null || room === null) return false;
    if (game.config.board.map === undefined || tilePixels(frame, view) >= TINY) return false;
    const origin = host.getBoundingClientRect();
    const tap = { x: e.clientX - origin.left, y: e.clientY - origin.top };
    const meant = placeMeant(game, targets, boardAt(frame, view, tap), tilePixels(frame, view));
    if (meant === null) return true;
    // The middle of the room between the controls at the top and those at the bottom.
    const half = origin.height / 2;
    const rects = controls(host);
    const top = Math.max(0, ...rects.filter((r) => r.bottom < half).map((r) => r.bottom));
    const bottom = Math.min(origin.height, ...rects.filter((r) => r.top > half).map((r) => r.top));
    setMotion({ glide: false, flying: true });
    setView(viewWith(frame, meant, { x: origin.width / 2, y: (top + bottom) / 2 }, CLOSE));
    return true;
  };

  const lift = (e: PointerEvent) => {
    fingers.current.delete(e.pointerId);
  };
  return (
    <>
      <div
        ref={surface}
        className="board-surface"
        data-testid="flat-surface"
        onPointerDown={(e) => {
          if (e.isPrimary) {
            fingers.current.clear(); // forget any finger whose lifting was missed
            press.current = { x: e.clientX, y: e.clientY, dragged: false };
          } else press.current.dragged = true;
          fingers.current.set(e.pointerId, at(e));
        }}
        onPointerMove={(e) => {
          const held = fingers.current;
          if (!held.has(e.pointerId)) return;
          const p = press.current;
          if (!p.dragged) {
            if (Math.hypot(e.clientX - p.x, e.clientY - p.y) <= SLIP) return;
            p.dragged = true;
            // From here on the mouse may leave the window without losing the board.
            e.currentTarget.setPointerCapture(e.pointerId);
          }
          const before = [...held.values()];
          held.set(e.pointerId, at(e));
          const after = [...held.values()];
          const [space, limit] = [size(), mostOf(box.current, size())];
          drag((v) => follow(v, before, after, space, limit));
        }}
        onPointerUp={lift}
        onPointerCancel={lift}
        onClickCapture={(e) => {
          // A key press on a spot has no pointer and always counts.
          if (e.detail === 0) return;
          // The end of a drag is not a tap.
          if (press.current.dragged || cameCloser(e)) e.stopPropagation();
        }}
      >
        <div
          ref={box}
          className="flat-board"
          data-glide={motion.glide}
          style={
            frame === null
              ? undefined
              : {
                  left: frame.left,
                  top: frame.top,
                  width: frame.width,
                  height: frame.height,
                  right: 'auto',
                  bottom: 'auto',
                }
          }
        >
          <div
            className="flat-view h-full w-full origin-top-left"
            data-flying={motion.flying}
            style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }}
          >
            {children(frame?.turned ?? false)}
          </div>
        </div>
      </div>
      {view === REST ? null : (
        <ResetView
          onReset={() => {
            setView(REST);
            const next = measure.current();
            if (next !== null) setFrame(next);
            setMotion({ glide: false, flying: true });
          }}
        />
      )}
    </>
  );
}
