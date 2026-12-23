import type { Action, GameHints, GameView } from '@/engine';
import { t } from '@/i18n';
import { SeatBadge } from '../board/SeatMarker';
import { Button } from '../components/Button';
import { colourIndex, seatName } from '../game/format';
import { HandRow } from './HandRow';
import { Sheet } from './Sheet';

/** The robber stands beside several players: whom to take a card from. */
export function StealSheet({
  view,
  hints,
  run,
}: {
  view: GameView;
  hints: GameHints;
  run: (action: Action) => void;
}) {
  if (hints.stealTargets.length === 0) return null;
  // Three side by side are narrow: the badge goes above the name.
  const narrow = hints.stealTargets.length > 2;
  return (
    <Sheet
      title={t('steal.title')}
      hand={
        <HandRow
          view={view}
          label={(r, n) => t('upright.inHand', { resource: t(`resource.${r}`), n })}
          onTap={() => undefined}
        />
      }
      actions={
        <div className="up-row" data-testid="steal">
          {hints.stealTargets.map((s) => {
            const count = view.seats[s]?.handCount ?? 0;
            const name = seatName(view, s);
            return (
              <Button
                key={s}
                variant="primary"
                className={`grow ${narrow ? 'flex-col gap-0 text-sm' : ''}`}
                aria-label={t('steal.from', { name, count })}
                onClick={() => {
                  run({ type: 'STEAL_FROM', seat: s });
                }}
              >
                <SeatBadge
                  seat={colourIndex(view.seats[s]?.colour ?? 'c1')}
                  size={narrow ? 18 : 26}
                />
                <span
                  className={`flex max-w-full min-w-0 flex-col leading-tight ${narrow ? 'items-center' : 'items-start'}`}
                >
                  <span className="max-w-full truncate">{name}</span>
                  <span className="font-body text-xs font-extrabold">
                    {t('steal.cards', { count })}
                  </span>
                </span>
              </Button>
            );
          })}
        </div>
      }
    >
      <p className="text-center font-extrabold">{t('upright.stealWho')}</p>
    </Sheet>
  );
}
