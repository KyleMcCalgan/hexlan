import { t } from '@/i18n';
import { baseBankRate } from '@/session';
import { Art } from '../art';
import { Button } from '../components/Button';
import { RESOURCE_LIST, resourceName } from '../game/format';
import { bankAdd, bankBack, bankCost, bankLabel, countOf } from '../game/trade';
import { HandRow } from './HandRow';
import { GetRow, Line, MinusRow, type SheetParts } from './parts';
import type { TradeProps } from './trade-parts';

/** Trades with the bank: the cards that are wanted on top, the lots that pay for them by tapping the hand. */
export function bankParts({
  view,
  hints,
  onBank,
  form,
  onForm,
  state,
  message,
}: TradeProps): SheetParts {
  const { bankGive, bankTake } = form;
  const { hand, problem } = state;
  const rates = hints.bankRates;
  const cost = bankCost(bankGive, rates);
  const body = (
    <div className="up-stack bank-trade" data-testid="bank-trade">
      <Line title={t('trade.offerWant')}>{message}</Line>
      <GetRow
        count={(r) => countOf(bankTake, r)}
        off={(r) => view.bankCounts[r] < 1}
        label={(r, n) => {
          const label = t('trade.takeTile', {
            resource: resourceName(r),
            left: view.bankCounts[r],
          });
          return n === 0 ? label : t('trade.bankChosen', { label, n });
        }}
        onTap={(r) => {
          onForm(bankAdd(form, 'get', r, rates, hand, view.bankCounts));
        }}
      />
      {/* A resource is on one side only, so one button between the two serves both. */}
      <MinusRow
        has={(r) => bankGive.includes(r) || bankTake.includes(r)}
        onBack={(r) => {
          onForm(bankBack(form, r));
        }}
      />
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
        // A tapped token may stand for a lot the hand cannot pay: nothing is shown as gone then.
        taken={Object.fromEntries(
          RESOURCE_LIST.map((r) => [r, (cost[r] ?? 0) > hand[r] ? 0 : (cost[r] ?? 0)]),
        )}
        off={(r) => hand[r] < rates[r]}
        label={(r, left) => {
          const label = t('trade.giveTile', {
            resource: resourceName(r),
            rate: rates[r],
            have: hand[r],
          });
          const n = cost[r] ?? 0;
          return n === 0 ? label : t('trade.bankGiven', { label, n, left });
        }}
        under={(r) => (
          <>
            {/* Better than everybody's rate, so a harbour gives it. */}
            {rates[r] < baseBankRate(view.config) ? <Art name="harbour" size={14} /> : null}
            {t('trade.rate', { rate: rates[r] })}
          </>
        )}
        onTap={(r) => {
          onForm(bankAdd(form, 'give', r, rates, hand, view.bankCounts));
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
          onBank(form);
        }}
      >
        {bankLabel(form, rates)}
      </Button>
    ),
  };
}
