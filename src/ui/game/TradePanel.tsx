import { useState } from 'react';
import type { Action, GameHints, GameView, Resource, SeatId } from '@/engine';
import { t } from '@/i18n';
import { Button } from '../components/Button';
import { Panel } from '../components/Panel';
import { Stepper } from '../components/Stepper';
import { RESOURCE_LIST, bundleText, resourceName, seatName } from './format';

interface TradePanelProps {
  view: GameView;
  hints: GameHints;
  run: (action: Action) => void;
}

type Counts = Record<Resource, number>;
const zero = (): Counts => ({ brick: 0, lumber: 0, wool: 0, grain: 0, ore: 0 });
const nonZero = (c: Counts): Partial<Counts> =>
  Object.fromEntries(RESOURCE_LIST.filter((r) => c[r] > 0).map((r) => [r, c[r]]));

const SELECT = 'min-h-11 border border-ink-900/40 px-2';

export function TradePanel({ view, hints, run }: TradePanelProps) {
  const me = hints.seat;
  const trade = view.pendingTrade;
  const mine = view.me?.hand;
  const inMain = view.turn.phase === 'MAIN' && hints.myTurn;
  const [give, setGive] = useState<Resource>('brick');
  const [take, setTake] = useState<Resource>('ore');
  const [offerGive, setOfferGive] = useState<Counts>(zero());
  const [offerWant, setOfferWant] = useState<Counts>(zero());
  const [to, setTo] = useState<SeatId[]>([]);

  if (me === null || mine === undefined) return null;
  const others = view.seatOrder.filter((s) => s !== me);
  const rate = hints.bankRates[give];
  const bankReason = !inMain
    ? t('act.need.turn')
    : give === take
      ? t('trade.take')
      : mine[give] < rate
        ? t('act.need.cards')
        : undefined;
  const offerSent = trade?.from === me;
  const recipients = to.filter((s) => others.includes(s));
  const proposeReason = !inMain
    ? t('act.need.turn')
    : recipients.length === 0 ||
        RESOURCE_LIST.every((r) => offerGive[r] === 0) ||
        RESOURCE_LIST.every((r) => offerWant[r] === 0)
      ? t('trade.offerTo')
      : undefined;

  return (
    <Panel title={t('trade.title')}>
      <div className="flex flex-col gap-2" data-testid="bank-trade">
        <h3 className="font-bold">{t('trade.bank')}</h3>
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex flex-col text-sm font-bold">
            {t('trade.give')}
            <select
              aria-label={t('trade.give')}
              value={give}
              className={SELECT}
              onChange={(e) => {
                setGive(e.target.value as Resource);
              }}
            >
              {RESOURCE_LIST.map((r) => (
                <option key={r} value={r}>
                  {`${resourceName(r)} (${t('trade.rate', { rate: hints.bankRates[r] })})`}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col text-sm font-bold">
            {t('trade.take')}
            <select
              aria-label={t('trade.take')}
              value={take}
              className={SELECT}
              onChange={(e) => {
                setTake(e.target.value as Resource);
              }}
            >
              {RESOURCE_LIST.map((r) => (
                <option key={r} value={r}>
                  {resourceName(r)}
                </option>
              ))}
            </select>
          </label>
          <Button
            disabledReason={bankReason}
            onClick={() => {
              run({ type: 'BANK_TRADE', give, giveCount: rate, take });
            }}
          >
            {t('trade.bankButton')}
          </Button>
        </div>
      </div>

      {view.config.tradeMode === 'bankOnly' ? (
        <p>{t('trade.bankOnly')}</p>
      ) : (
        <div className="flex flex-col gap-2" data-testid="player-trade">
          <h3 className="font-bold">{t('trade.players')}</h3>
          {trade === null && inMain ? (
            <>
              <fieldset className="flex flex-col gap-1">
                <legend className="font-bold">{t('trade.offerGive')}</legend>
                {RESOURCE_LIST.map((r) => (
                  <Stepper
                    key={r}
                    label={`${t('trade.offerGive')}: ${resourceName(r)}`}
                    value={offerGive[r]}
                    min={0}
                    max={mine[r]}
                    onChange={(n) => {
                      setOfferGive((c) => ({ ...c, [r]: n }));
                    }}
                  />
                ))}
              </fieldset>
              <fieldset className="flex flex-col gap-1">
                <legend className="font-bold">{t('trade.offerWant')}</legend>
                {RESOURCE_LIST.map((r) => (
                  <Stepper
                    key={r}
                    label={`${t('trade.offerWant')}: ${resourceName(r)}`}
                    value={offerWant[r]}
                    min={0}
                    max={19}
                    onChange={(n) => {
                      setOfferWant((c) => ({ ...c, [r]: n }));
                    }}
                  />
                ))}
              </fieldset>
              <fieldset className="flex flex-wrap gap-3">
                <legend className="font-bold">{t('trade.offerTo')}</legend>
                {others.map((s) => (
                  <label key={s} className="flex min-h-11 items-center gap-2">
                    <input
                      type="checkbox"
                      checked={to.includes(s)}
                      onChange={(e) => {
                        setTo((cur) =>
                          e.target.checked ? [...cur, s] : cur.filter((x) => x !== s),
                        );
                      }}
                    />
                    {seatName(view, s)}
                  </label>
                ))}
              </fieldset>
              <Button
                disabledReason={proposeReason}
                onClick={() => {
                  run({
                    type: 'PROPOSE_TRADE',
                    give: nonZero(offerGive),
                    want: nonZero(offerWant),
                    to: recipients,
                  });
                  setOfferGive(zero());
                  setOfferWant(zero());
                }}
              >
                {t('trade.propose')}
              </Button>
            </>
          ) : null}

          {trade !== null && offerSent ? (
            <div data-testid="my-offer" className="flex flex-col gap-2">
              <p>
                {t('trade.yourOffer', {
                  give: bundleText(trade.give),
                  want: bundleText(trade.want),
                })}
              </p>
              <ul>
                {trade.to.map((s) => (
                  <li key={s}>
                    {t(
                      trade.responses[s] === 'accept'
                        ? 'trade.accepted'
                        : trade.responses[s] === 'decline'
                          ? 'trade.declined'
                          : 'trade.pending',
                      { name: seatName(view, s) },
                    )}
                  </li>
                ))}
              </ul>
              {trade.to
                .filter((s) => trade.responses[s] === 'accept')
                .map((s) => (
                  <Button
                    key={s}
                    variant="primary"
                    onClick={() => {
                      run({ type: 'CONFIRM_TRADE', tradeId: trade.id, with: s });
                    }}
                  >
                    {t('trade.confirmWith', { name: seatName(view, s) })}
                  </Button>
                ))}
              <Button
                onClick={() => {
                  run({ type: 'CANCEL_TRADE', tradeId: trade.id });
                }}
              >
                {t('trade.cancel')}
              </Button>
            </div>
          ) : null}

          {trade !== null && !offerSent ? (
            <div data-testid="incoming-offer" className="flex flex-col gap-2">
              <p>
                {t('trade.incoming', {
                  name: seatName(view, trade.from),
                  give: bundleText(trade.give),
                  want: bundleText(trade.want),
                })}
              </p>
              {trade.to.includes(me) ? (
                trade.responses[me] === undefined ? (
                  <div className="flex gap-2">
                    <Button
                      variant="primary"
                      onClick={() => {
                        run({ type: 'RESPOND_TRADE', tradeId: trade.id, accept: true });
                      }}
                    >
                      {t('trade.accept')}
                    </Button>
                    <Button
                      onClick={() => {
                        run({ type: 'RESPOND_TRADE', tradeId: trade.id, accept: false });
                      }}
                    >
                      {t('trade.decline')}
                    </Button>
                  </div>
                ) : (
                  <p>
                    {t(
                      trade.responses[me] === 'accept' ? 'trade.youAccepted' : 'trade.youDeclined',
                    )}
                  </p>
                )
              ) : null}
            </div>
          ) : null}
        </div>
      )}
    </Panel>
  );
}
