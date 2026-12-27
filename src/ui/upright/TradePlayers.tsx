import { t } from '@/i18n';
import { Art } from '../art';
import { SeatBadge } from '../board/SeatMarker';
import { Button } from '../components/Button';
import { RESOURCE_LIST, colourIndex, resourceName, seatName } from '../game/format';
import { added, cannotAdd, givenIn, putBack, toggled, wantedIn } from '../game/trade';
import { HandRow } from './HandRow';
import { GetRow, Line, MinusRow, type SheetParts } from './parts';
import type { TradeProps } from './trade-parts';

/** An offer being put together: what is wanted on top, what is given by tapping the hand. */
export function playersParts({ view, run, form, onForm, state, message }: TradeProps): SheetParts {
  const { draft, left } = form;
  const { hand, others, to, problem } = state;
  const max = view.config.supplies.bank;
  const body = (
    <div className="up-stack" data-testid="player-trade">
      <Line title={t('trade.offerWant')}>{message}</Line>
      <GetRow
        count={(r) => Math.max(0, draft[r])}
        off={(r) => cannotAdd(draft, 'get', r, hand, max) !== null}
        label={(r, n) => t('trade.addGet', { resource: resourceName(r), n })}
        onTap={(r) => {
          onForm(added(draft, 'get', r, hand, max));
        }}
      />
      {/* A resource is on one side only, so one button between the two serves both. */}
      <MinusRow
        has={(r) => draft[r] !== 0}
        onBack={(r) => {
          onForm({ refused: null, draft: putBack(draft, r) });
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
        taken={Object.fromEntries(
          RESOURCE_LIST.map((r) => [r, Math.min(hand[r], Math.max(0, -draft[r]))]),
        )}
        off={(r) => draft[r] > 0}
        label={(r, n) =>
          t('upright.giveMore', {
            resource: resourceName(r),
            n: Math.max(0, -draft[r]),
            left: n,
          })
        }
        onTap={(r) => {
          onForm(added(draft, 'give', r, hand, max));
        }}
      />
    ),
    actions: (
      <>
        <fieldset className="up-to">
          <legend className="sr-only">{t('trade.offerTo')}</legend>
          {others.map((s) => (
            <label key={s} className="tile min-w-0 flex-1 flex-col gap-0 px-1 py-0.5 text-xs">
              <input
                type="checkbox"
                checked={!left.includes(s)}
                onChange={() => {
                  onForm(toggled(left, s));
                }}
              />
              <SeatBadge seat={colourIndex(view.seats[s]?.colour ?? 'c1')} size={22} />
              <span className="max-w-full truncate">{seatName(view, s)}</span>
              <span className="tile-tick" aria-hidden="true">
                <Art name="check" size={12} />
              </span>
            </label>
          ))}
        </fieldset>
        <Button
          variant="confirm"
          className="grow text-lg"
          disabledReason={problem ?? undefined}
          onUnavailable={(reason) => {
            onForm({ refused: reason });
          }}
          onClick={() => {
            run({ type: 'PROPOSE_TRADE', give: givenIn(draft), want: wantedIn(draft), to });
          }}
        >
          {t('trade.propose')}
        </Button>
      </>
    ),
  };
}
