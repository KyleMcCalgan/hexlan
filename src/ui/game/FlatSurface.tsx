import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import type { Point } from '../board/geometry';
import { REST, follow, mostZoom, zoomAt, type Size } from './flat-view';
import { ResetView } from './ResetView';

/** Moving further than this turns a tap into a drag. The same as on the 3D board. */
const SLIP = 10;

/** How far the drawing inside `box` can be zoomed. */
function mostOf(box: HTMLElement | null, room: Size): number | undefined {
  const board = box?.querySelector('svg')?.viewBox.baseVal;
  return board === undefined ? undefined : mostZoom(board, room);
}

/**
 * The whole screen behind the controls while the flat board is shown. It moves like the 3D board: one finger or the
 * mouse drags it, two fingers or the wheel zoom it.
 */
export function FlatSurface({ children }: { children: ReactNode }) {
  const surface = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [view, setView] = useState(REST);
  const fingers = useRef(new Map<number, Point>());
  const press = useRef({ x: 0, y: 0, dragged: false });

  const at = (e: { clientX: number; clientY: number }): Point => {
    const origin = box.current?.getBoundingClientRect();
    return { x: e.clientX - (origin?.left ?? 0), y: e.clientY - (origin?.top ?? 0) };
  };
  const size = () => ({
    width: box.current?.clientWidth ?? 1,
    height: box.current?.clientHeight ?? 1,
  });

  // React listens to the wheel passively, and then a pinch on a trackpad would zoom the page.
  useEffect(() => {
    const el = surface.current;
    if (el === null) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const point = at(e);
      const factor = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015));
      setView((v) => zoomAt(v, point, factor, size(), mostOf(box.current, size())));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', onWheel);
    };
  }, []);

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
          const [room, limit] = [size(), mostOf(box.current, size())];
          setView((v) => follow(v, before, after, room, limit));
        }}
        onPointerUp={lift}
        onPointerCancel={lift}
        onClickCapture={(e) => {
          // The end of a drag is not a tap; a key press on a spot has no pointer and always counts.
          if (e.detail !== 0 && press.current.dragged) e.stopPropagation();
        }}
      >
        <div ref={box} className="flat-board">
          <div
            className="h-full w-full origin-top-left"
            style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }}
          >
            {children}
          </div>
        </div>
      </div>
      {view === REST ? null : (
        <ResetView
          onReset={() => {
            setView(REST);
          }}
        />
      )}
    </>
  );
}
