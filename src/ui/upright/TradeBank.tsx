import { t } from '@/i18n';
import { baseBankRate } from '@/session';
import { Art } from '../art';
import { Button } from '../components/Button';
import { RESOURCE_LIST, bundleText, resourceName } from '../game/format';
import { bankProblem, pickFor } from '../game/trade';
import { HandRow } from './HandRow';
import { Line, type SheetParts } from './parts';
import type { TradeProps } from './trade-parts';

/** A trade with the bank: the kind that is wanted on top, the kind that pays by tapping the hand. */
export function bankParts({
  view,
  hints,
  run,
  form,
  onForm,
  state,
  message,
  name,
}: TradeProps & { name: string }): SheetParts {
  const { give, take } = form;
  const { hand, problem } = state;
  const rates = hints.bankRates;
  const body = (
    <div className="up-stack bank-trade" data-testid="bank-trade">
      <Line title={t('trade.offerWant')}>{message}</Line>
      <div className="up-five">
        {RESOURCE_LIST.map((r) => (
          <label
            key={r}
            className={`pick-tile up-get ${take === r ? 'pick-tile-gain' : ''} ${view.bankCounts[r] < 1 ? 'tile-faded' : ''}`}
            data-testid={`get-${r}`}
          >
            <input
              type="radio"
              name={name}
              aria-label={t('trade.takeTile', {
                resource: resourceName(r),
                left: view.bankCounts[r],
              })}
              checked={take === r}
              onChange={() => {
                onForm({ refused: null, ...pickFor(form, 'get', r) });
              }}
            />
            <Art name={r} size={32} />
            {take === r ? (
              <span className="delta pick-badge" aria-hidden="true">
                +1
              </span>
            ) : null}
          </label>
        ))}
      </div>
      <Line title={t('trade.offerGive')}>
        <span className="text-sm">{t('upright.fromHand')}</span>
      </Line>
    </div>
  );
  return {
    body,
    hand: (
      <HandRow
        view={view}
        taken={give !== null && hand[give] >= rates[give] ? { [give]: rates[give] } : {}}
        off={(r) => hand[r] < rates[r]}
        label={(r) => {
          const label = t('trade.giveTile', {
            resource: resourceName(r),
            rate: rates[r],
            have: hand[r],
          });
          return give === r ? t('upright.chosen', { label }) : label;
        }}
        under={(r) => (
          <>
            {/* Better than everybody's rate, so a harbour gives it. */}
            {rates[r] < baseBankRate(view.config) ? <Art name="harbour" size={14} /> : null}
            {t('trade.rate', { rate: rates[r] })}
          </>
        )}
        onTap={(r) => {
          // Too few of them: say so and keep what was chosen.
          onForm(
            hand[r] < rates[r]
              ? { refused: bankProblem(r, take, rates, hand, view.bankCounts) }
              : { refused: null, ...pickFor(form, 'give', r) },
          );
        }}
      />
    ),
    actions: (
      <Button
        variant="confirm"
        className="grow text-lg"
        disabledReason={problem ?? undefined}
        onUnavailable={(reason) => {
          onForm({ refused: reason });
        }}
        onClick={() => {
          if (give !== null && take !== null)
            run({ type: 'BANK_TRADE', give, giveCount: rates[give], take });
        }}
      >
        {give === null || take === null
          ? t('trade.title')
          : t('trade.bankDo', {
              give: bundleText({ [give]: rates[give] }),
              take: bundleText({ [take]: 1 }),
            })}
      </Button>
    ),
  };
}
