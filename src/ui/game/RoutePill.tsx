import { t } from '@/i18n';
import { RoadShape } from '../board/PieceShapes';
import type { ShownRoute } from './use-route';
import { colourIndex, seatName } from './format';
import type { GameView } from '@/engine';

const count = (n: number) => t(n === 1 ? 'route.one' : 'route.many', { n });

/** How many roads the route on the board has, beside a road in its owner's colour. */
export function RoutePill({ view, shown }: { view: GameView; shown: ShownRoute | null }) {
  if (shown === null) return null;
  return (
    <span className="pill route-pill" aria-hidden="true" data-testid="route-count">
      <svg viewBox="-13 -10 26 17" width="28" height="18">
        <RoadShape
          from={{ x: -17, y: 4 }}
          to={{ x: 17, y: -4 }}
          seat={colourIndex(view.seats[shown.owner]?.colour ?? 'c1')}
        />
      </svg>
      <span className="tabular-nums">{count(shown.route.length)}</span>
    </span>
  );
}

/** The same for a screen reader. It is always in the page, so that a new text is read out. */
export function RouteStatus({ view, shown }: { view: GameView; shown: ShownRoute | null }) {
  return (
    <p role="status" className="sr-only">
      {shown === null
        ? ''
        : t('route.of', { name: seatName(view, shown.owner), roads: count(shown.route.length) })}
    </p>
  );
}
