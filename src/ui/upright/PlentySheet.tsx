import { t } from '@/i18n';
import { Art } from '../art';
import { Button } from '../components/Button';
import { plentyCount, plentyTake, ruleText } from '../game/dev-cards';
import { chosenTotal } from '../game/discard';
import { RESOURCE_LIST, resourceName } from '../game/format';
import type { CardStepProps } from './card-step';
import { HandRow } from './HandRow';
import { Line, MinusRow } from './parts';
import { Sheet } from './Sheet';

/** Year of Plenty: take the cards out of the bank, then confirm. */
export function PlentySheet({ view, form, onForm, onPlay, onClose, onBack }: CardStepProps) {
  const chosen = form.plenty;
  const count = plentyCount(view.bankCounts);
  const total = chosenTotal(chosen);
  const take = total === count ? plentyTake(chosen) : null;
  return (
    <Sheet
      title={t('dev.year_of_plenty')}
      onClose={onClose}
      testId="plenty"
      hand={
        <HandRow
          view={view}
          label={(r, n) => t('upright.inHand', { resource: t(`resource.${r}`), n })}
          onTap={() => undefined}
        />
      }
      actions={
        <>
          <Button variant="danger" className="grow" onClick={onBack}>
            {t('act.cancel')}
          </Button>
          <Button
            variant="confirm"
            className="grow text-lg"
            disabledReason={
              count === 0
                ? t('dev.bankAllGone')
                : take === null
                  ? t('dev.need.cards', { n: count - total })
                  : undefined
            }
            onUnavailable={() => undefined}
            onClick={() => {
              if (take !== null) onPlay({ type: 'PLAY_YEAR_OF_PLENTY', take });
            }}
          >
            {t('dev.confirm')}
          </Button>
        </>
      }
    >
      <p className="up-rule">
        {count === 0 ? t('dev.bankAllGone') : ruleText('year_of_plenty', view)}
      </p>
      <Line title={t('trade.offerWant')}>
        <p role="status" className="bubble shrink-0 py-0.5">
          {t('discard.progress', { n: total, count })}
        </p>
      </Line>
      <div className="up-five">
        {RESOURCE_LIST.map((r) => {
          const n = chosen[r];
          const off = total >= count || n >= view.bankCounts[r];
          return (
            <button
              key={r}
              type="button"
              className={`pick-tile up-get up-bank ${n > 0 ? 'pick-tile-gain' : ''}`}
              aria-disabled={off || undefined}
              data-testid={`get-${r}`}
              onClick={() => {
                if (!off) onForm({ plenty: { ...chosen, [r]: n + 1 } });
              }}
            >
              <Art name={r} size={32} />
              <span className="sr-only">
                {t('pick.add', { resource: resourceName(r) })}.{' '}
                {t('pick.group', { resource: t(`resource.${r}`), n, have: view.bankCounts[r] })}
              </span>
              {/* What the bank still has. */}
              <span className="up-left" aria-hidden="true">
                {view.bankCounts[r] - n}
              </span>
              {n === 0 ? null : (
                <span className="delta pick-badge" aria-hidden="true">{`+${n}`}</span>
              )}
            </button>
          );
        })}
      </div>
      <MinusRow
        has={(r) => chosen[r] > 0}
        empty={(r) => (view.bankCounts[r] === 0 ? t('dev.bankEmpty') : null)}
        onBack={(r) => {
          onForm({ plenty: { ...chosen, [r]: chosen[r] - 1 } });
        }}
      />
    </Sheet>
  );
}
