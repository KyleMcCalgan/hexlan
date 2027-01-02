import { useEffect, useRef, type ReactNode } from 'react';
import type { ScreenPoint } from '@/board3d';
import type { Resource } from '@/engine';
import { t } from '@/i18n';
import { Art } from '../art';
import { Button } from '../components/Button';
import { controls } from './board-controls';
import { dockCallout, isClear, placeCallout } from './callout';
import { RESOURCE_LIST, bundleText } from './format';

interface PlaceCalloutProps {
  /** What the tick does, for example "Build a road". */
  label: string;
  /** What it means, when that is more than the price. */
  about?: { title: string; detail: string } | undefined;
  /** Shown above the buttons when the piece has to be paid for. */
  cost: Partial<Record<Resource, number>> | null;
  /** In place of the tick: buttons for what has to be chosen first, such as road or ship. */
  either?: ReactNode;
  onConfirm: () => void;
  onCancel: () => void;
}

/** The question itself: what it does, what it costs, a tick and a cross. */
function AskCard({ label, about, cost, either, onConfirm, onCancel }: PlaceCalloutProps) {
  return (
    <div role="group" aria-label={label} className="callout ui-scale" data-testid="callout">
      {about === undefined ? null : (
        <div className="max-w-48 text-center">
          <p className="text-base font-extrabold">{about.title}</p>
          <p className="text-sm">{about.detail}</p>
        </div>
      )}
      {cost === null || either !== undefined ? null : (
        <>
          <p className="text-center text-base font-extrabold">{label}</p>
          <p className="flex justify-center gap-2.5 text-sm font-extrabold">
            <span className="sr-only">{bundleText(cost)}</span>
            {RESOURCE_LIST.filter((r) => cost[r] !== undefined).map((r) => (
              <span key={r} className="inline-flex items-center" aria-hidden="true">
                <Art name={r} size={22} />
                {`×${String(cost[r])}`}
              </span>
            ))}
          </p>
        </>
      )}
      <div className="flex justify-center gap-2">
        {either ?? (
          <Button variant="confirm" className="w-16" aria-label={label} onClick={onConfirm}>
            <Art name="check" size={26} />
          </Button>
        )}
        <Button variant="danger" className="w-16" aria-label={t('place.cancel')} onClick={onCancel}>
          <Art name="cross" size={24} />
        </Button>
      </div>
    </div>
  );
}

/** Must match the rule for .callout-box in kit.css. */
const DOCKED = '(max-height: 480px)';
const TAIL_REACH = 230;
const plus = (p: ScreenPoint, by: ScreenPoint, k: number): ScreenPoint => ({
  x: p.x + by.x * k,
  y: p.y + by.y * k,
});

/** What the upright screen leaves free between the strip at the top and the part at the bottom. */
function clearBand(origin: DOMRect) {
  const edge = (selector: string) => document.querySelector(selector)?.getBoundingClientRect();
  return {
    top: (edge('.up-top')?.bottom ?? origin.top) - origin.top + 4,
    bottom: (edge('.up-foot')?.top ?? origin.bottom) - origin.top - 4,
  };
}

/** The chosen spot, on either board. */
const chosenSpot = () => document.querySelector<HTMLElement | SVGElement>('[data-chosen="true"]');

/**
 * A card about a spot on the board. On a phone it stays over the sea at the right, above the buttons (kit.css), where
 * it hides nothing. On larger screens it sits beside the spot and follows it while the board moves. It finds the spot
 * in the page, so it works the same over the 3D and the flat board.
 */
export function Callout({
  find,
  tile,
  tail: pointed,
  docked: atEdge = false,
  onCancel,
  children,
}: {
  /** The spot in the page. Must stay the same function while the card is open. */
  find: () => HTMLElement | SVGElement | null;
  /** The spot is a whole tile, which has to stay in sight with what stands on it. */
  tile: boolean;
  /** Draw a pointer to the spot. */
  tail: boolean;
  /** On an upright phone: under the strip or above the bottom part, away from the spot (dockCallout). */
  docked?: boolean;
  onCancel: () => void;
  children: ReactNode;
}) {
  const layer = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const tail = useRef<SVGPolygonElement>(null);

  useEffect(() => {
    const [root, box, line] = [layer.current, card.current, tail.current];
    if (root === null || box === null || line === null) return;
    let frame = 0;
    let last = '';
    let shift: ScreenPoint | null = null;
    const follow = () => {
      frame = requestAnimationFrame(follow);
      const spot = find()?.getBoundingClientRect();
      // A straight line on the flat board can have no width or no height, but not neither.
      if (spot === undefined || (spot.width === 0 && spot.height === 0)) return;
      const origin = root.getBoundingClientRect();
      const at = {
        x: spot.left + spot.width / 2 - origin.left,
        y: spot.top + spot.height / 2 - origin.top,
      };
      const size = { width: box.offsetWidth, height: box.offsetHeight };
      const band = atEdge ? clearBand(origin) : null;
      const now = [at.x, at.y, spot.height, size.width, size.height, origin.width, origin.height]
        .concat(band === null ? [] : [band.top, band.bottom])
        .join();
      if (now === last) return;
      last = now;
      const screen = { width: origin.width, height: origin.height };
      if (band !== null) {
        const tileRect = {
          left: spot.left - origin.left,
          top: spot.top - origin.top,
          right: spot.right - origin.left,
          bottom: spot.bottom - origin.top,
        };
        const dock = dockCallout(tileRect, size, screen, band);
        box.style.visibility = 'visible';
        box.style.transform = `translate(${dock.x}px, ${dock.y}px)`;
        line.setAttribute('points', '');
        return;
      }
      const obstacles = controls(root);
      // The robber stands up above its tile.
      const gap = tile ? spot.height * 0.5 + 40 : undefined;
      const place = (to: ScreenPoint) => {
        box.style.visibility = 'visible';
        const end = { x: to.x + size.width / 2, y: to.y + size.height / 2 };
        const length = Math.hypot(end.x - at.x, end.y - at.y) || 1;
        const side = { x: (-(end.y - at.y) / length) * 11, y: ((end.x - at.x) / length) * 11 };
        // A pointer right across the board would hide more than it explains.
        const shown =
          length <= TAIL_REACH && pointed ? [at, plus(end, side, 1), plus(end, side, -1)] : [];
        line.setAttribute('points', shown.map((p) => `${p.x},${p.y}`).join(' '));
      };
      if (window.matchMedia(DOCKED).matches) {
        box.style.transform = '';
        shift = null;
        const docked = box.getBoundingClientRect();
        place({ x: docked.left - origin.left, y: docked.top - origin.top });
        return;
      }
      // Keep the side it is on while the board moves, unless something is in the way there.
      let to = shift === null ? null : { x: at.x + shift.x, y: at.y + shift.y };
      if (to === null || !isClear(to, size, at, screen, obstacles, gap)) {
        to = placeCallout(at, size, screen, obstacles, gap);
        shift = { x: to.x - at.x, y: to.y - at.y };
      }
      box.style.transform = `translate(${to.x}px, ${to.y}px)`;
      place(to);
    };
    follow();
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [find, tile, pointed, atEdge]);

  // With a keyboard the next key press should answer the question; with a finger nothing should look chosen.
  useEffect(() => {
    if (document.activeElement?.matches(':focus-visible') === true)
      card.current?.querySelector('button')?.focus();
  }, []);

  // Escape says no wherever the focus is: after a click with the mouse it is not in the card.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (card.current?.contains(document.activeElement) === true) find()?.focus();
      onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, [find, onCancel]);

  return (
    <div ref={layer} className="pointer-events-none absolute inset-0 z-1">
      <svg className="absolute inset-0 h-full w-full" aria-hidden="true">
        <polygon ref={tail} className="callout-tail" />
      </svg>
      <div ref={card} className="callout-box">
        {children}
      </div>
    </div>
  );
}

/** The card with a tick and a cross for a previewed piece. */
export function PlaceCallout({
  robber,
  ...ask
}: PlaceCalloutProps & {
  /** It is the robber that moves, so the spot is a tile. */
  robber: boolean;
}) {
  return (
    <Callout find={chosenSpot} tile={robber} tail={!robber} onCancel={ask.onCancel}>
      <AskCard {...ask} />
    </Callout>
  );
}
