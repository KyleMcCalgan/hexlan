import { useId } from 'react';
import type { Action, GameHints, GameView } from '@/engine';
import { t } from '@/i18n';
import { Art } from '../art';
import { tradeState, type BankChoice, type TradeForm } from '../game/trade';
import { bankParts } from './TradeBank';
import { offerParts } from './TradeOut';
import { playersParts } from './TradePlayers';
import { Sheet } from './Sheet';

const TABS: TradeForm['tab'][] = ['players', 'bank'];

/** Offers to the other players and trades with the bank, on the player's own turn. */
export function TradeSheet({
  onClose,
  view,
  hints,
  run,
  onBank,
  form,
  onForm,
  error,
}: {
  view: GameView;
  hints: GameHints;
  run: (action: Action) => void;
  onBank: (choice: BankChoice) => void;
  form: TradeForm;
  onForm: (change: Partial<TradeForm>) => void;
  /** Why the host refused the last try. */
  error: string | null;
  onClose: () => void;
}) {
  const name = useId();
  const state = tradeState(view, hints, form, error);
  if (state === null) return null;
  const bad = error !== null || form.refused !== null;
  /* Always says what is still missing, and keeps its height whatever it says. */
  const message = (
    <p
      role={error === null ? 'status' : 'alert'}
      className={`up-status ${bad ? 'text-bad' : ''}`}
      data-testid="trade-message"
    >
      {state.message}
    </p>
  );
  const props = { view, hints, run, onBank, form, onForm, state, message };
  const { body, hand, actions } =
    form.tab === 'bank'
      ? bankParts(props)
      : state.mine === null
        ? playersParts(props)
        : offerParts(props, state.mine);
  return (
    <Sheet title={t('trade.title')} onClose={onClose} testId="trade" hand={hand} actions={actions}>
      {view.config.tradeMode === 'bankOnly' ? (
        <p className="up-status justify-center">{t('trade.bankOnly')}</p>
      ) : (
        <fieldset className="flex gap-1.5">
          <legend className="sr-only">{t('trade.with')}</legend>
          {TABS.map((id) => (
            <label key={id} className="tile min-h-11 flex-1 px-2">
              <input
                type="radio"
                name={`${name}-tab`}
                checked={form.tab === id}
                onChange={() => {
                  onForm({ tab: id, refused: null });
                }}
              />
              {t(`trade.tab.${id}`)}
              <span className="tile-tick" aria-hidden="true">
                <Art name="check" size={12} />
              </span>
            </label>
          ))}
        </fieldset>
      )}
      {body}
    </Sheet>
  );
}
