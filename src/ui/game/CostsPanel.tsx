import type { GameHints, GameView, Resource } from '@/engine';
import { t } from '@/i18n';
import { COSTS } from '@/session';
import { Art, type ArtName } from '../art';
import { RESOURCE_LIST, bundleText } from './format';

type Item = 'road' | 'ship' | 'settlement' | 'city' | 'devCard';

const ITEMS: readonly { id: Item; art: ArtName }[] = [
  { id: 'road', art: 'road' },
  { id: 'ship', art: 'ship' },
  { id: 'settlement', art: 'settlement' },
  { id: 'city', art: 'city' },
  { id: 'devCard', art: 'cards' },
];

/** Why something cannot be built or bought now, or undefined when it can. The host still judges the action itself. */
export function whyNot(view: GameView, hints: GameHints, item: Item): string | undefined {
  const hand = view.me?.hand;
  if (hand === undefined) return t('act.need.turn');
  const cost: Partial<Record<Resource, number>> = COSTS[item];
  const missing = Object.fromEntries(
    RESOURCE_LIST.map((r) => [r, Math.max(0, (cost[r] ?? 0) - hand[r])] as const),
  );
  if (Object.values(missing).some((n) => n > 0)) {
    return t('build.need', { cards: bundleText(missing) });
  }
  if (item === 'devCard') return hints.canBuyDevCard ? undefined : t('reason.DEV_DECK_EMPTY');
  if (left(view, item) === 0) return t('reason.NO_PIECES_LEFT');
  const spots = {
    road: hints.roadEdges,
    ship: hints.shipEdges,
    settlement: hints.settlementVertices,
    city: hints.cityVertices,
  }[item];
  return spots.length > 0 ? undefined : t('act.need.spot');
}

function left(view: GameView, item: Item): number {
  if (item === 'devCard') return view.devDeckCount;
  const remaining = view.forSeat === 'public' ? undefined : view.seats[view.forSeat]?.remaining;
  if (remaining === undefined) return 0;
  return {
    road: remaining.roads,
    ship: remaining.ships ?? 0,
    settlement: remaining.settlements,
    city: remaining.cities,
  }[item];
}

/** What everything costs, how many are left and, on the player's own turn, why it is unavailable. For reading only. */
export function CostsPanel({ view, hints }: { view: GameView; hints: GameHints }) {
  const asking = hints.myTurn && view.turn.phase === 'MAIN';
  return (
    <ul className="flex flex-col gap-1.5" data-testid="costs">
      {ITEMS.filter(({ id }) => id !== 'ship' || view.config.seas !== undefined).map(
        ({ id, art }) => {
          const reason = asking ? whyNot(view, hints, id) : undefined;
          const cost: Partial<Record<Resource, number>> = COSTS[id];
          return (
            <li key={id} className="card-row flex items-center gap-2 px-2 py-1.5">
              <Art name={art} size={36} />
              <div className="min-w-0 grow">
                <div className="flex flex-wrap items-baseline gap-x-2">
                  <span className="font-extrabold">{t(`build.${id}`)}</span>
                  <span className="text-xs text-ink-700">
                    {t(id === 'devCard' ? 'build.inDeck' : 'build.left', { n: left(view, id) })}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-2 text-sm font-bold">
                  <span className="sr-only">{bundleText(cost)}</span>
                  {RESOURCE_LIST.filter((r) => cost[r] !== undefined).map((r) => (
                    <span key={r} className="inline-flex items-center" aria-hidden="true">
                      <Art name={r} size={20} />
                      {`×${String(cost[r])}`}
                    </span>
                  ))}
                  {reason === undefined ? null : (
                    <span className="text-xs font-extrabold text-bad">{reason}</span>
                  )}
                </div>
              </div>
            </li>
          );
        },
      )}
    </ul>
  );
}
