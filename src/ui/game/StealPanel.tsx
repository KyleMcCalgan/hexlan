import type { Action, GameHints, GameView } from '@/engine';
import { t } from '@/i18n';
import { Art } from '../art';
import { SeatBadge } from '../board/SeatMarker';
import { Button } from '../components/Button';
import { colourIndex, resourceName, seatName } from './format';
import type { Show } from './show';

/** More card backs than this would not fit; the number beside them is always right. */
const MAX_BACKS = 7;

export function StealPanel({
  view,
  hints,
  run,
}: {
  view: GameView;
  hints: GameHints;
  run: (action: Action) => void;
}) {
  if (hints.stealTargets.length === 0) return null;
  return (
    <ul className="flex flex-col gap-2" data-testid="steal">
      {hints.stealTargets.map((s) => {
        const count = view.seats[s]?.handCount ?? 0;
        return (
          <li key={s} className="card-row flex items-center gap-2 p-1.5 pl-2.5">
            <SeatBadge seat={colourIndex(view.seats[s]?.colour ?? 'c1')} size={28} />
            <div className="w-24 min-w-0">
              <p className="truncate font-extrabold">{seatName(view, s)}</p>
              <p className="text-sm">{t('steal.cards', { count })}</p>
            </div>
            <span className="flex min-w-0 grow -space-x-4 pr-4" aria-hidden="true">
              {Array.from({ length: Math.min(count, MAX_BACKS) }, (_, i) => (
                <Art key={i} name="cardBack" size={36} />
              ))}
            </span>
            <Button
              variant="primary"
              aria-label={t('steal.from', { name: seatName(view, s), count })}
              onClick={() => {
                run({ type: 'STEAL_FROM', seat: s });
              }}
            >
              {t('steal.button')}
            </Button>
          </li>
        );
      })}
    </ul>
  );
}

/** The stolen card for a moment in the middle. Only the thief and the victim see which one it was. */
export function StolenCard({
  view,
  steal,
  gone,
}: {
  view: GameView;
  steal: NonNullable<Show['steal']>;
  /** The card is on its way; the message stays. */
  gone: boolean;
}) {
  const { from, to, card } = steal;
  const [thief, victim] = [seatName(view, to), seatName(view, from)];
  const text =
    card === null
      ? t('stolen.other', { to: thief, from: victim })
      : to === view.forSeat
        ? t('stolen.byMe', { card: resourceName(card), name: victim })
        : t('stolen.fromMe', { card: resourceName(card), name: thief });
  return (
    <div className="stolen" data-testid="stolen">
      <div className={`stolen-card ${gone ? 'opacity-0' : ''}`} data-steal-card="">
        <Art name={card ?? 'cardBack'} size={72} />
      </div>
      <p role="status" className="bubble text-base">
        {text}
      </p>
    </div>
  );
}
