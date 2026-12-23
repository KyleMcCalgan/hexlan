import { useId, useState, type ReactNode } from 'react';
import type { Action, GameHints, GameView, Resource, SeatId } from '@/engine';
import { t } from '@/i18n';
import { baseBankRate } from '@/session';
import { Art } from '../art';
import { SeatBadge } from '../board/SeatMarker';
import { Button } from '../components/Button';
import { RESOURCE_LIST, bundleText, colourIndex, resourceName, seatName } from './format';
import { Swap } from './OfferCard';
import {
  NO_DRAFT,
  addOne,
  bankProblem,
  cannotAdd,
  draftOf,
  givenIn,
  offerProblem,
  putBack,
  startSide,
  wantedIn,
  type Draft,
  type Side,
} from './trade';

interface TradePanelProps {
  view: GameView;
  hints: GameHints;
  run: (action: Action) => void;
  /** The resource whose token was tapped to come here: it is already part of the trade. */
  start?: Resource | null;
  /** The player whose page was open: the offer goes to them alone, until others are added. */
  only?: SeatId | null;
  /** Why the host refused the last try. */
  error: string | null;
}

type Tab = 'players' | 'bank';
const TABS: Tab[] = ['players', 'bank'];

/** For the player whose turn it is: offers to the others, and trades with the bank. */
export function TradePanel({
  view,
  hints,
  run,
  start = null,
  only = null,
  error,
}: TradePanelProps) {
  const bankOnly = view.config.tradeMode === 'bankOnly';
  const [tab, setTab] = useState<Tab>(bankOnly ? 'bank' : 'players');
  const side = start === null || view.me === undefined ? null : startSide(view.me.hand, start);
  const [draft, setDraft] = useState<Draft>(
    start === null || side === null ? NO_DRAFT : addOne(NO_DRAFT, side, start),
  );
  const [left, setLeft] = useState<readonly SeatId[]>(
    only === null ? [] : view.seatOrder.filter((s) => s !== only),
  );
  const [give, setGive] = useState<Resource | null>(side === 'give' ? start : null);
  const [take, setTake] = useState<Resource | null>(side === 'get' ? start : null);
  /** Why the last tap did nothing. */
  const [refused, setRefused] = useState<string | null>(null);
  const name = useId();

  const me = hints.seat;
  const hand = view.me?.hand;
  if (me === null || hand === undefined) return null;
  const others = view.seatOrder.filter((s) => s !== me);
  const to = others.filter((s) => !left.includes(s));
  const mine = view.pendingTrade?.from === me ? view.pendingTrade : null;
  const answers = mine === null ? [] : mine.to.map((s) => mine.responses[s]);
  const nobody = answers.length > 0 && answers.every((a) => a === 'decline');

  const problem =
    tab === 'bank'
      ? bankProblem(give, take, hints.bankRates, hand, view.bankCounts)
      : mine === null
        ? offerProblem(draft, hand, to)
        : null;
  const message =
    error ??
    refused ??
    problem ??
    (tab === 'bank' || mine === null
      ? t('trade.ready')
      : t(nobody ? 'trade.nobody' : 'trade.waiting'));

  const add = (side: Side, r: Resource) => {
    const why = cannotAdd(draft, side, r, hand, view.config.supplies.bank);
    setRefused(why);
    if (why === null) setDraft(addOne(draft, side, r));
  };
  const pick = (side: Side, r: Resource) => {
    setRefused(null);
    // The same resource on both sides is no trade: the newer choice wins.
    if (side === 'give') {
      setGive(r);
      if (take === r) setTake(null);
    } else {
      setTake(r);
      if (give === r) setGive(null);
    }
  };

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
                    setTab(id);
                    setRefused(null);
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
        <div className="bank-trade flex flex-col gap-2.5" data-testid="bank-trade">
          <Row label={t('trade.offerGive')}>
            {RESOURCE_LIST.map((r) => (
              <BankTile
                key={r}
                name={`${name}-give`}
                resource={r}
                label={t('trade.giveTile', {
                  resource: resourceName(r),
                  rate: hints.bankRates[r],
                  have: hand[r],
                })}
                chosen={give === r}
                faded={hand[r] < hints.bankRates[r]}
                have={hand[r]}
                onChoose={() => {
                  pick('give', r);
                }}
              >
                <span className="flex items-center gap-0.5 text-sm">
                  {/* Better than everybody's rate, so a harbour gives it. */}
                  {hints.bankRates[r] < baseBankRate(view.config) ? (
                    <Art name="harbour" size={16} />
                  ) : null}
                  {t('trade.rate', { rate: hints.bankRates[r] })}
                </span>
              </BankTile>
            ))}
          </Row>
          <Row label={t('trade.offerWant')}>
            {RESOURCE_LIST.map((r) => (
              <BankTile
                key={r}
                name={`${name}-take`}
                resource={r}
                label={t('trade.takeTile', { resource: resourceName(r), left: view.bankCounts[r] })}
                chosen={take === r}
                faded={view.bankCounts[r] < 1}
                onChoose={() => {
                  pick('get', r);
                }}
              />
            ))}
          </Row>
          <div className="self-center">
            <Button
              variant="confirm"
              className="min-w-64"
              disabledReason={problem ?? undefined}
              onUnavailable={setRefused}
              onClick={() => {
                if (give !== null && take !== null)
                  run({ type: 'BANK_TRADE', give, giveCount: hints.bankRates[give], take });
              }}
            >
              {give === null || take === null
                ? t('trade.title')
                : t('trade.bankDo', {
                    give: bundleText({ [give]: hints.bankRates[give] }),
                    take: bundleText({ [take]: 1 }),
                  })}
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
            {/* A resource is on one side only, so one button between the two rows serves both. */}
            <Row label={<Art name="trade" size={26} />}>
              {RESOURCE_LIST.map((r) =>
                draft[r] === 0 ? (
                  <span key={r} className="h-12" />
                ) : (
                  <Button
                    key={r}
                    className="w-full p-0 text-xl"
                    aria-label={t('pick.remove', { resource: resourceName(r) })}
                    onClick={() => {
                      setRefused(null);
                      setDraft(putBack(draft, r));
                    }}
                  >
                    <span aria-hidden="true">−</span>
                  </Button>
                ),
              )}
            </Row>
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
                      setRefused(null);
                      setLeft(left.includes(s) ? left.filter((x) => x !== s) : [...left, s]);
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
                  <span
                    role="status"
                    className="flex shrink-0 items-center gap-1 text-sm font-bold"
                  >
                    <span className="sr-only">{who}</span>
                    {answer === undefined ? (
                      <span className="spinner size-5" aria-hidden="true" />
                    ) : answer === 'accept' ? (
                      <Art name="check" size={20} className="text-leaf-500" />
                    ) : (
                      <Art name="cross" size={18} className="text-berry-500" />
                    )}
                    {t(
                      answer === undefined
                        ? 'trade.pending'
                        : answer === 'accept'
                          ? 'trade.accepted'
                          : 'trade.declined',
                    )}
                  </span>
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
                setDraft(draftOf(mine.give, mine.want));
                setLeft(others.filter((s) => !mine.to.includes(s)));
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

/** One resource of an offer: a tap adds a card. */
function AddTile({
  resource,
  side,
  n,
  have,
  off,
  onAdd,
}: {
  resource: Resource;
  side: Side;
  n: number;
  /** Cards in hand, for the side that gives. */
  have: number | null;
  off: boolean;
  onAdd: () => void;
}) {
  return (
    <button
      type="button"
      className={`pick-tile trade-tile ${n === 0 ? '' : side === 'give' ? 'pick-tile-chosen' : 'pick-tile-gain'}`}
      aria-disabled={off || undefined}
      data-testid={`${side}-${resource}`}
      onClick={onAdd}
    >
      <Art name={resource} size={34} />
      <span className="sr-only">
        {t(side === 'give' ? 'trade.addGive' : 'trade.addGet', {
          resource: resourceName(resource),
          n,
        })}
      </span>
      {have === null ? null : (
        <span className="count" aria-hidden="true">
          {have - n}
        </span>
      )}
      {n === 0 ? null : (
        <span
          className={`delta pick-badge ${side === 'give' ? 'delta-loss' : ''}`}
          aria-hidden="true"
        >
          {side === 'give' ? `−${n}` : `+${n}`}
        </span>
      )}
    </button>
  );
}

/** One resource of a trade with the bank: exactly one per row is chosen. */
function BankTile({
  name,
  resource,
  label,
  chosen,
  faded,
  have,
  onChoose,
  children,
}: {
  name: string;
  resource: Resource;
  label: string;
  chosen: boolean;
  faded: boolean;
  /** Cards in hand, for the side that gives. */
  have?: number;
  onChoose: () => void;
  children?: ReactNode;
}) {
  return (
    <label className={`tile trade-tile flex-col gap-0 px-1 py-1 ${faded ? 'tile-faded' : ''}`}>
      <input type="radio" name={name} aria-label={label} checked={chosen} onChange={onChoose} />
      <span className="flex items-center gap-1">
        <Art name={resource} size={34} />
        {have === undefined ? null : (
          <span className="count" aria-hidden="true">
            {have}
          </span>
        )}
      </span>
      {children}
      <span className="tile-tick" aria-hidden="true">
        <Art name="check" size={12} />
      </span>
    </label>
  );
}
