import type { Action, GameHints, GameView, Resource } from '@/engine';
import { t } from '@/i18n';
import { Button } from '../components/Button';
import { chosenTotal, discardOf } from '../game/discard';
import { resourceName } from '../game/format';
import { HandRow } from './HandRow';
import { MinusRow } from './parts';
import { Sheet } from './Sheet';

/** A 7 with too many cards in hand: half of them have to go. */
export function DiscardSheet({
  view,
  hints,
  run,
  chosen,
  onChoose,
}: {
  view: GameView;
  hints: GameHints;
  run: (action: Action) => void;
  chosen: Readonly<Record<Resource, number>>;
  onChoose: (resource: Resource, n: number) => void;
}) {
  const hand = view.me?.hand;
  const owed = hints.discardOwed;
  if (owed === 0 || hand === undefined) return null;
  const total = chosenTotal(chosen);
  const none = (r: Resource) => total >= owed || chosen[r] >= hand[r];
  return (
    <Sheet
      title={t('discard.need', { count: owed })}
      testId="discard"
      hand={
        <HandRow
          view={view}
          taken={chosen}
          off={none}
          label={(r, n) =>
            t('upright.discardToken', { resource: resourceName(r), n: chosen[r], left: n })
          }
          onTap={(r) => {
            if (!none(r)) onChoose(r, chosen[r] + 1);
          }}
        />
      }
      actions={
        <Button
          variant="primary"
          className="grow text-lg"
          disabledReason={total === owed ? undefined : t('discard.need', { count: owed })}
          onUnavailable={() => undefined}
          onClick={() => {
            run(discardOf(chosen));
          }}
        >
          {t('discard.confirm')}
        </Button>
      }
    >
      <div className="up-line">
        <span>{t(total >= owed ? 'discard.enough' : 'upright.tapCards')}</span>
        <p role="status" className="bubble shrink-0 py-0.5">
          {t('discard.progress', { n: total, count: owed })}
        </p>
      </div>
      <MinusRow
        has={(r) => chosen[r] > 0}
        onBack={(r) => {
          onChoose(r, chosen[r] - 1);
        }}
      />
    </Sheet>
  );
}
