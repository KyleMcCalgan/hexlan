import {
  memo,
  useEffect,
  useEffectEvent,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type RefObject,
} from 'react';
import type { EdgeId, HexId, Fog, MapShape } from '@/engine';
import { t } from '@/i18n';
import { freePortPlaces, topology } from '@/session';
import { hexCorners, toPoints, type Point } from '../../board/geometry';
import { HEX_SIZE, hexPoint, parseHex } from '../../game/board-geometry';
import type { FlatView } from '../../game/flat-view';
import {
  FREE_PLACE,
  fitView,
  hexAt,
  hexesBetween,
  isArrow,
  moveGrid,
  nearest,
  portPoint,
  reveal,
  stepHex,
  stepPoint,
  toGrid,
  zoomGrid,
  type Box,
} from './grid-maths';
import { EndlessLines, Land } from './Pictures';
import { hexesOf, roomFor, type Room } from './shape';

export type Tool = 'land' | 'ports' | 'fog' | 'move';

/** Moving further than this turns a tap into a drag. The same as on the boards of the game. */
const SLIP = 10;
/** How far from a harbour's place a tap still counts, in CSS pixels: a target of 56 px. */
const REACH = 28;

export interface Strokes {
  begin: (hex: HexId) => void;
  extend: (hexes: HexId[]) => void;
  end: () => void;
  cancel: () => void;
}

interface GridProps {
  shape: MapShape;
  /** What the tiles in fog hide. */
  fog: Fog;
  tool: Tool;
  /** Null while the whole map is to be shown. */
  view: FlatView | null;
  onView: (change: (view: FlatView | null) => FlatView) => void;
  /** The part of the screen that no control covers. */
  free: RefObject<HTMLElement | null>;
  strokes: Strokes;
  onPort: (edge: EdgeId) => void;
}

/**
 * The drawing surface. Land and Fog: one finger draws. Harbours and Move: one finger moves the grid. Two fingers always move
 * and zoom it, whatever the tool; a stroke that a second finger interrupts is taken back.
 */
export function Grid({ shape, fog, tool, view, onView, free, strokes, onPort }: GridProps) {
  const surface = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<{ size: Box; free: Box } | null>(null);
  const fingers = useRef(new Map<number, Point>());
  const gesture = useRef<'stroke' | 'tap' | 'move' | null>(null);
  const from = useRef<Point>({ x: 0, y: 0 });
  /** Where the keyboard is. */
  const [cursor, setCursor] = useState<HexId | null>(null);
  const [port, setPort] = useState<EdgeId | null>(null);
  const helpId = useId();

  const size = place?.size ?? { left: 0, top: 0, width: 1, height: 1 };
  const shown = view ?? fitView(shape.tiles, place?.free ?? size);
  const room = useMemo(() => roomFor(shape.tiles), [shape.tiles]);
  const land = useMemo(() => new Set(shape.tiles), [shape.tiles]);
  const places = useMemo(() => (tool === 'ports' ? freePortPlaces(shape) : []), [tool, shape]);
  const pointOf = (edge: EdgeId) =>
    shape.ports.includes(edge) ? portPoint(edge, land) : portPoint(edge, land, FREE_PLACE);

  useEffect(() => {
    const [el, open] = [surface.current, free.current];
    if (el === null || open === null) return;
    const measure = () => {
      const s = el.getBoundingClientRect();
      const f = open.getBoundingClientRect();
      setPlace({
        size: { left: 0, top: 0, width: s.width, height: s.height },
        free: { left: f.left - s.left, top: f.top - s.top, width: f.width, height: f.height },
      });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    observer.observe(open);
    return () => {
      observer.disconnect();
    };
  }, [free]);

  const at = (e: { clientX: number; clientY: number }): Point => {
    const origin = surface.current?.getBoundingClientRect();
    return { x: e.clientX - (origin?.left ?? 0), y: e.clientY - (origin?.top ?? 0) };
  };
  const zoom = (point: Point, factor: number) => {
    onView((v) => zoomGrid(v ?? shown, point, factor, size, room));
  };
  const onWheel = useEffectEvent((e: WheelEvent) => {
    e.preventDefault();
    if (gesture.current !== 'stroke')
      zoom(at(e), Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)));
  });
  // React listens to the wheel passively, and then a pinch on a trackpad would zoom the page.
  useEffect(() => {
    const el = surface.current;
    if (el === null) return;
    const listen = (e: WheelEvent) => {
      onWheel(e);
    };
    el.addEventListener('wheel', listen, { passive: false });
    return () => {
      el.removeEventListener('wheel', listen);
    };
  }, []);

  const tapCoast = (p: Point) => {
    const reach = REACH / shown.scale;
    const edge =
      nearest([...shape.ports, ...places], pointOf, p, reach) ??
      nearest(topology(shape.tiles).coast, pointOf, p, reach);
    if (edge !== null) onPort(edge);
  };

  const onPointerDown = (e: PointerEvent) => {
    if (e.isPrimary) fingers.current.clear(); // forget any finger whose lifting was missed
    const p = at(e);
    fingers.current.set(e.pointerId, p);
    e.currentTarget.setPointerCapture(e.pointerId);
    // From now on the map stays where it is, also when it grows.
    onView((v) => v ?? shown);
    if (fingers.current.size > 1) {
      if (gesture.current === 'stroke') strokes.cancel();
      gesture.current = 'move';
    } else if (e.pointerType === 'mouse' && e.button !== 0) gesture.current = 'move';
    else if (tool === 'land' || tool === 'fog') {
      gesture.current = 'stroke';
      from.current = toGrid(shown, p);
      strokes.begin(hexAt(from.current));
    } else {
      gesture.current = 'tap';
      from.current = p;
    }
  };
  const onPointerMove = (e: PointerEvent) => {
    const held = fingers.current;
    if (!held.has(e.pointerId)) return;
    const p = at(e);
    if (gesture.current === 'stroke') {
      const to = toGrid(shown, p);
      strokes.extend(hexesBetween(from.current, to));
      from.current = to;
      held.set(e.pointerId, p);
      return;
    }
    if (gesture.current === 'tap') {
      if (Math.hypot(p.x - from.current.x, p.y - from.current.y) <= SLIP) return;
      gesture.current = 'move';
    }
    const before = [...held.values()];
    held.set(e.pointerId, p);
    const after = [...held.values()];
    onView((v) => moveGrid(v ?? shown, before, after, size, room));
  };
  const lift = (e: PointerEvent, tapped: boolean) => {
    if (!fingers.current.delete(e.pointerId)) return;
    if (gesture.current === 'stroke') strokes.end();
    else if (gesture.current === 'tap' && tapped && tool === 'ports')
      tapCoast(toGrid(shown, from.current));
    if (fingers.current.size === 0) gesture.current = null;
  };

  const middle = (): Point => {
    const box = place?.free ?? size;
    return toGrid(shown, { x: box.left + box.width / 2, y: box.top + box.height / 2 });
  };
  const goTo = (p: Point) => {
    onView((v) => reveal(v ?? shown, p, place?.free ?? size));
  };
  const hex = cursor ?? hexAt(middle());
  const coast = [...shape.ports, ...places];
  const edge =
    port !== null && coast.includes(port) ? port : nearest(coast, pointOf, middle(), Infinity);
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === '+' || e.key === '=') zoom({ x: size.width / 2, y: size.height / 2 }, 1.25);
    else if (e.key === '-') zoom({ x: size.width / 2, y: size.height / 2 }, 0.8);
    else if (isArrow(e.key)) {
      if (tool === 'ports') {
        const next =
          edge === null ? null : (stepPoint(coast, pointOf, pointOf(edge), e.key) ?? edge);
        setPort(next);
        if (next !== null) goTo(pointOf(next));
      } else {
        // The first press shows where the keyboard is.
        const next = cursor === null ? hex : stepHex(hex, e.key);
        setCursor(next);
        goTo(hexPoint(next));
      }
    } else if (e.key === 'Enter' || e.key === ' ') {
      if (tool === 'ports') {
        if (edge === null) return;
        setPort(edge);
        onPort(edge);
      } else {
        setCursor(hex);
        onView((v) => v ?? shown);
        strokes.begin(hex);
        strokes.end();
      }
    } else return;
    e.preventDefault();
  };

  const { q, r } = parseHex(hex) ?? { q: 0, r: 0 };
  const spoken =
    tool === 'ports'
      ? port === null
        ? ''
        : t(shape.ports.includes(port) ? 'editor.onPort' : 'editor.onPlace')
      : cursor === null
        ? ''
        : t(land.has(cursor) ? 'editor.onLand' : 'editor.onWater', {
            row: r,
            column: q + Math.floor(r / 2),
          });

  return (
    <>
      <div
        ref={surface}
        className="ed-surface sea"
        role="application"
        tabIndex={0}
        aria-label={t('editor.grid')}
        aria-describedby={helpId}
        data-testid="map-grid"
        data-tool={tool}
        data-view={`${shown.x} ${shown.y} ${shown.scale}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(e) => {
          lift(e, true);
        }}
        onPointerCancel={(e) => {
          lift(e, false);
        }}
        onContextMenu={(e) => {
          e.preventDefault();
        }}
        onKeyDown={onKeyDown}
      >
        {place === null ? null : (
          <svg aria-hidden="true" focusable="false">
            <g transform={`translate(${shown.x} ${shown.y}) scale(${shown.scale})`}>
              <EndlessLines />
              <Cells room={room} />
              <Land shape={shape} fog={fog} />
              {places.map((e) => {
                const p = pointOf(e);
                return (
                  <g
                    key={e}
                    data-place={e}
                    transform={`translate(${p.x} ${p.y})`}
                    className="ed-place"
                  >
                    <circle r="9" />
                    <path d="M-4.500 0h9M0-4.500v9" />
                  </g>
                );
              })}
              {tool === 'ports' ? (
                edge === null ? null : (
                  <circle className="ed-cursor" r="19" cx={pointOf(edge).x} cy={pointOf(edge).y} />
                )
              ) : (
                <polygon
                  className="ed-cursor"
                  points={toPoints(hexCorners(hexPoint(hex), HEX_SIZE))}
                />
              )}
            </g>
          </svg>
        )}
      </div>
      <p id={helpId} className="sr-only">
        {t('editor.keys')}
      </p>
      <p className="sr-only" aria-live="polite" data-testid="grid-spoken">
        {spoken}
      </p>
    </>
  );
}

/** The hexes that can become land. */
const Cells = memo(function Cells({ room }: { room: Room }) {
  const d = hexesOf(room)
    .map((h) => `M${toPoints(hexCorners(hexPoint(h), HEX_SIZE))}Z`)
    .join('');
  return <path d={d} className="ed-cells" />;
});
