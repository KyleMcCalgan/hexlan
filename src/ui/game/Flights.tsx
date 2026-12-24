import { useEffect, useRef } from 'react';
import { Art } from '../art';
import { DevCardBack } from './DevCard';
import { FLIGHT_MS, flightGap, type Flight } from './show';

const centre = (selector: string) => {
  const box = document.querySelector(selector)?.getBoundingClientRect();
  return box === undefined || box.width === 0
    ? null
    : { x: box.left + box.width / 2, y: box.top + box.height / 2 };
};

function FlyingCard({ flight, wait, me }: { flight: Flight; me: string; wait: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const { hex, from: giver, seat, resource } = flight;
  useEffect(() => {
    const el = ref.current;
    if (el === null) return;
    // Both boards and the controls mark these places, so the way is measured on the page as it is now.
    // A card of this player without a resource is a development card.
    const own = resource === null ? '[data-card-stack]' : `[data-hand="${resource}"]`;
    const player = (id: string) => centre(id === me ? own : `[data-seat-pill="${id}"]`);
    const from =
      hex !== null
        ? centre(`[data-lit="${hex}"]`)
        : giver !== undefined
          ? player(giver)
          : centre('[data-shown-card]');
    const to = player(seat);
    if (from === null || to === null) return;
    const at = (p: { x: number; y: number }, scale: number) =>
      `translate(${p.x}px, ${p.y}px) translate(-50%, -50%) scale(${scale})`;
    const middle = { x: (from.x + to.x) / 2, y: Math.min(from.y, to.y) * 0.4 + from.y * 0.6 - 30 };
    const flightAnimation = el.animate(
      [
        { transform: at(from, 0.3), opacity: 0 },
        { transform: at({ x: from.x, y: from.y - 14 }, 1.1), opacity: 1, offset: 0.25 },
        { transform: at(middle, 1), opacity: 1, offset: 0.6 },
        { transform: at(to, 0.55), opacity: 1 },
      ],
      { duration: FLIGHT_MS, delay: wait, easing: 'ease-in-out' },
    );
    return () => {
      flightAnimation.cancel();
    };
  }, [hex, giver, seat, resource, me, wait]);
  return (
    <div ref={ref} className="fly-card">
      {/* As above: this player knows every resource card of their own, so an unknown one is a development card. */}
      {resource === null && seat === me && hex === null && giver === undefined ? (
        <DevCardBack />
      ) : (
        <Art name={resource ?? 'cardBack'} size={36} />
      )}
    </div>
  );
}

/** The cards on their way from the board to the players. Decoration only: the counts are in the tokens and the log. */
export function Flights({ flights, me }: { flights: readonly Flight[]; me: string }) {
  const gap = flightGap(flights.length);
  return (
    <div className="pointer-events-none fixed inset-0 z-3" aria-hidden="true" data-testid="flights">
      {flights.map((f, i) => (
        <FlyingCard key={i} flight={f} me={me} wait={i * gap} />
      ))}
    </div>
  );
}
