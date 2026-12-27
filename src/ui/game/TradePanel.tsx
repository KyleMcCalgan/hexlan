import { useId, type ReactNode } from 'react';
import type { Action, GameHints, GameView, Resource } from '@/engine';
import { t } from '@/i18n';
import { baseBankRate } from '@/session';
import { Art } from '../art';
import { SeatBadge } from '../board/SeatMarker';
import { Button } from '../components/Button';
import { AnswerMark } from './AnswerMark';
import { RESOURCE_LIST, bundleText, colourIndex, resourceName, seatName } from './format';
import { Swap } from './OfferCard';
import {
  added,
  bankAdd,
  bankBack,
  bankCost,
  bankLabel,
  cannotAdd,
  countOf,
  givenIn,
  putBack,
  reopened,
  toggled,
  tradeState,
  wantedIn,
  type BankChoice,
  type Side,
  type TradeForm,
} from './trade';

interface TradePanelProps {
  view: GameView;
  hints: GameHints;
  run: (action: Action) => void;
  /** Sends the chosen trades with the bank, one after another. */
  onBank: (choice: BankChoice) => void;
  /** What has been chosen so far. */
  form: TradeForm;
  onForm: (change: Partial<TradeForm>) => void;
  /** Why the host refused the last try. */
  error: string | null;
}

const TABS: TradeForm['tab'][] = ['players', 'bank'];

/** For the player whose turn it is: offers to the others, and trades with the bank. */
export function TradePanel({ view, hints, run, onBank, form, onForm, error }: TradePanelProps) {
  const bankOnly = view.config.tradeMode === 'bankOnly';
  const { tab, draft, left, bankGive, bankTake, refused } = form;
  const setRefused = (reason: string | null) => {
    onForm({ refused: reason });
  };
  const name = useId();

  const state = tradeState(view, hints, form, error);
  if (state === null) return null;
  const { hand, others, to, mine, nobody, problem, message } = state;

  const add = (side: Side, r: Resource) => {
    onForm(added(draft, side, r, hand, view.config.supplies.bank));
  };
  const rates = hints.bankRates;
  const cost = bankCost(bankGive, rates);
  const forBank = (side: Side, r: Resource) => bankAdd(form, side, r, rates, hand, view.bankCounts);

  return (
    <div className="flex flex-col gap-1.5" data-testid="trade">
      <div className="flex items-center gap-2">
        {bankOnly ? null : (
          <fieldset className="flex shrink-0 gap-1.5">
            <legend className="sr-only">{t('trade.with')}</legend>
            {TABS.map((id) => (
              <label key={id} className="tile min-h-12 px-3">
                <input
                  type="radio"
                  name={`${name}-tab`}
                  checked={tab === id}
                  onChange={() => {
                    onForm({ tab: id, refused: null });
                  }}
                />
                {t(`trade.tab.${id}`)}
              </label>
            ))}
          </fieldset>
        )}
        {/* Always says what is still missing, so nobody has to tap a grey button to find out. */}
        <p
          role={error === null ? 'status' : 'alert'}
          className={`min-w-0 grow text-center text-sm leading-tight font-bold ${error === null && refused === null ? '' : 'text-bad'}`}
          data-testid="trade-message"
        >
          {bankOnly ? `${t('trade.bankOnly')} ` : ''}
          {message}
        </p>
      </div>

      {tab === 'bank' ? (
        <div className="bank-trade flex flex-col gap-1.5" data-testid="bank-trade">
          <div className="flex flex-col gap-1">
            <Row label={t('trade.offerGive')}>
              {RESOURCE_LIST.map((r) => {
                const n = cost[r] ?? 0;
                const label = t('trade.giveTile', {
                  resource: resourceName(r),
                  rate: rates[r],
                  have: hand[r],
                });
                return (
                  <AddTile
                    key={r}
                    resource={r}
                    side="give"
                    // A tapped token may stand for a lot the hand cannot pay: nothing is shown as gone then.
                    n={n > hand[r] ? 0 : n}
                    have={hand[r]}
                    off={hand[r] < rates[r]}
                    says={n === 0 ? label : t('trade.bankGiven', { label, n, left: hand[r] - n })}
                    onAdd={() => {
                      onForm(forBank('give', r));
                    }}
                  >
                    <span className="flex items-center gap-0.5 text-sm font-bold">
                      {/* Better than everybody's rate, so a harbour gives it. */}
                      {rates[r] < baseBankRate(view.config) ? (
                        <Art name="harbour" size={16} />
                      ) : null}
                      {t('trade.rate', { rate: rates[r] })}
                    </span>
                  </AddTile>
                );
              })}
            </Row>
            <BackRow
              has={(r) => bankGive.includes(r) || bankTake.includes(r)}
              onBack={(r) => {
                onForm(bankBack(form, r));
              }}
            />
            <Row label={t('trade.offerWant')}>
              {RESOURCE_LIST.map((r) => {
                const n = countOf(bankTake, r);
                const label = t('trade.takeTile', {
                  resource: resourceName(r),
                  left: view.bankCounts[r],
                });
                return (
                  <AddTile
                    key={r}
                    resource={r}
                    side="get"
                    n={n}
                    have={null}
                    off={view.bankCounts[r] < 1}
                    says={n === 0 ? label : t('trade.bankChosen', { label, n })}
                    onAdd={() => {
                      onForm(forBank('get', r));
                    }}
                  />
                );
              })}
            </Row>
          </div>
          <div className="self-center">
            <Button
              variant="confirm"
              className="min-w-64"
              disabledReason={problem ?? undefined}
              onUnavailable={setRefused}
              onClick={() => {
                onBank(form);
              }}
            >
              {bankLabel(form, rates)}
            </Button>
          </div>
        </div>
      ) : mine === null ? (
        <div className="flex flex-col gap-1.5" data-testid="player-trade">
          <div className="flex flex-col gap-1">
            <Row label={t('trade.offerGive')}>
              {RESOURCE_LIST.map((r) => (
                <AddTile
                  key={r}
                  resource={r}
                  side="give"
                  n={Math.max(0, -draft[r])}
                  have={hand[r]}
                  off={cannotAdd(draft, 'give', r, hand, view.config.supplies.bank) !== null}
                  onAdd={() => {
                    add('give', r);
                  }}
                />
              ))}
            </Row>
            <BackRow
              has={(r) => draft[r] !== 0}
              onBack={(r) => {
                onForm({ refused: null, draft: putBack(draft, r) });
              }}
            />
            <Row label={t('trade.offerWant')}>
              {RESOURCE_LIST.map((r) => (
                <AddTile
                  key={r}
                  resource={r}
                  side="get"
                  n={Math.max(0, draft[r])}
                  have={null}
                  off={cannotAdd(draft, 'get', r, hand, view.config.supplies.bank) !== null}
                  onAdd={() => {
                    add('get', r);
                  }}
                />
              ))}
            </Row>
          </div>
          <div className="flex items-center gap-2">
            <fieldset className="flex min-w-0 grow gap-1.5">
              <legend className="sr-only">{t('trade.offerTo')}</legend>
              {others.map((s) => (
                <label key={s} className="tile min-h-12 max-w-44 min-w-0 flex-1 px-1.5 text-sm">
                  <input
                    type="checkbox"
                    checked={!left.includes(s)}
                    onChange={() => {
                      onForm(toggled(left, s));
                    }}
                  />
                  <SeatBadge seat={colourIndex(view.seats[s]?.colour ?? 'c1')} size={22} />
                  <span className="truncate">{seatName(view, s)}</span>
                  <span className="tile-tick" aria-hidden="true">
                    <Art name="check" size={12} />
                  </span>
                </label>
              ))}
            </fieldset>
            <Button
              variant="confirm"
              className="w-28"
              disabledReason={problem ?? undefined}
              onUnavailable={setRefused}
              onClick={() => {
                run({ type: 'PROPOSE_TRADE', give: givenIn(draft), want: wantedIn(draft), to });
              }}
            >
              {t('trade.propose')}
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-1.5" data-testid="my-offer">
          <ul className="flex flex-col gap-1.5">
            {mine.to.map((s) => {
              const answer = mine.responses[s];
              const who = seatName(view, s);
              return (
                <li key={s} className="card-row flex min-h-13 items-center gap-2 px-2">
                  <SeatBadge seat={colourIndex(view.seats[s]?.colour ?? 'c1')} size={26} />
                  <span className="min-w-0 grow basis-0 truncate font-extrabold">{who}</span>
                  <AnswerMark who={who} answer={answer} />
                  {answer === 'accept' ? (
                    <Button
                      variant="confirm"
                      className="max-w-52"
                      onClick={() => {
                        run({ type: 'CONFIRM_TRADE', tradeId: mine.id, with: s });
                      }}
                    >
                      <span className="truncate">{t('trade.confirmWith', { name: who })}</span>
                    </Button>
                  ) : null}
                </li>
              );
            })}
          </ul>
          <div className="flex items-center gap-2">
            <Swap
              left={mine.give}
              right={mine.want}
              says={t('trade.yourOffer', {
                give: bundleText(mine.give),
                want: bundleText(mine.want),
              })}
            />
            <Button
              variant={nobody ? 'primary' : 'danger'}
              className="w-36 px-2"
              onClick={() => {
                // Back to the offer as it was, so it can be changed and sent again.
                onForm(reopened(mine, others));
                run({ type: 'CANCEL_TRADE', tradeId: mine.id });
              }}
            >
              {t(nobody ? 'trade.adjust' : 'trade.cancel')}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

/** What the row is for, then one cell per resource. */
function Row({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="trade-row">
      <span className="flex justify-center text-center font-display text-sm leading-tight">
        {label}
      </span>
      {children}
    </div>
  );
}

/** A resource is on one side only, so one button between the two rows serves both. */
function BackRow({
  has,
  onBack,
}: {
  has: (resource: Resource) => boolean;
  onBack: (resource: Resource) => void;
}) {
  return (
    <Row label={<Art name="trade" size={26} />}>
      {RESOURCE_LIST.map((r) =>
        has(r) ? (
          <Button
            key={r}
            className="w-full p-0 text-xl"
            aria-label={t('pick.remove', { resource: resourceName(r) })}
            onClick={() => {
              onBack(r);
            }}
          >
            <span aria-hidden="true">−</span>
          </Button>
        ) : (
          <span key={r} className="h-12" />
        ),
      )}
    </Row>
  );
}

/** One resource of a trade: a tap adds a card, or for the bank a lot. */
function AddTile({
  resource,
  side,
  n,
  have,
  off,
  says,
  onAdd,
  children,
}: {
  resource: Resource;
  side: Side;
  /** Cards chosen. */
  n: number;
  /** Cards in hand, for the side that gives. */
  have: number | null;
  off: boolean;
  /** What a screen reader hears, when these are not the words of an offer. */
  says?: string;
  onAdd: () => void;
  /** Something small under the picture, such as the bank's rate. */
  children?: ReactNode;
}) {
  const face = (
    <>
      <Art name={resource} size={34} />
      {have === null ? null : (
        <span className="count" aria-hidden="true">
          {have - n}
        </span>
      )}
    </>
  );
  return (
    <button
      type="button"
      className={`pick-tile trade-tile ${n === 0 ? '' : side === 'give' ? 'pick-tile-chosen' : 'pick-tile-gain'}`}
      aria-disabled={off || undefined}
      data-testid={`${side}-${resource}`}
      onClick={onAdd}
    >
      <span className="sr-only">
        {says ??
          t(side === 'give' ? 'trade.addGive' : 'trade.addGet', {
            resource: resourceName(resource),
            n,
          })}
      </span>
      {children === undefined ? (
        face
      ) : (
        <span className="flex flex-col items-center">
          <span className="flex items-center gap-1">{face}</span>
          {children}
        </span>
      )}
      {n === 0 ? null : (
        <span
          // Beside something small the count stands high up: the badge goes to the other corner.
          className={`delta pick-badge ${side === 'give' ? 'delta-loss' : ''} ${side === 'give' && children !== undefined ? 'right-auto -left-1' : ''}`}
          aria-hidden="true"
        >
          {side === 'give' ? `−${n}` : `+${n}`}
        </span>
      )}
    </button>
  );
}
