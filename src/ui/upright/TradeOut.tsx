import type { TradeOffer } from '@/engine';
import { t } from '@/i18n';
import { SeatBadge } from '../board/SeatMarker';
import { Button } from '../components/Button';
import { AnswerMark } from '../game/AnswerMark';
import { bundleText, colourIndex, seatName } from '../game/format';
import { Swap } from '../game/OfferCard';
import { reopened } from '../game/trade';
import { HandRow } from './HandRow';
import type { SheetParts } from './parts';
import type { TradeProps } from './trade-parts';

/** The offer that is out: the swap, what everybody answered, and whom to trade with. */
export function offerParts(
  { view, run, onForm, state, message }: TradeProps,
  offer: TradeOffer,
): SheetParts {
  const { others, nobody } = state;
  const yes = offer.to.filter((s) => offer.responses[s] === 'accept');
  // With several buttons beside each other the name goes under the words.
  const stacked = yes.length > 1;
  const body = (
    <div className="up-stack" data-testid="my-offer">
      {message}
      <Swap
        left={offer.give}
        right={offer.want}
        labels={[t('trade.offerGive'), t('trade.offerWant')]}
        says={t('trade.yourOffer', {
          give: bundleText(offer.give),
          want: bundleText(offer.want),
        })}
      />
      <ul className="flex flex-col gap-1">
        {offer.to.map((s) => {
          const who = seatName(view, s);
          return (
            <li key={s} className="card-row flex min-h-9 items-center gap-2 px-2.5">
              <SeatBadge seat={colourIndex(view.seats[s]?.colour ?? 'c1')} size={22} />
              <span className="min-w-0 grow basis-0 truncate font-extrabold">{who}</span>
              <AnswerMark who={who} answer={offer.responses[s]} />
            </li>
          );
        })}
      </ul>
    </div>
  );
  return {
    body,
    hand: (
      <HandRow
        view={view}
        label={(r, n) => t('upright.inHand', { resource: t(`resource.${r}`), n })}
        onTap={() => undefined}
      />
    ),
    actions: (
      <>
        <Button
          variant={nobody ? 'primary' : 'danger'}
          className={`grow ${stacked ? 'px-1 text-sm' : ''}`}
          onClick={() => {
            // Back to the offer as it was, so it can be changed and sent again.
            onForm(reopened(offer, others));
            run({ type: 'CANCEL_TRADE', tradeId: offer.id });
          }}
        >
          {t(nobody ? 'trade.adjust' : 'trade.cancel')}
        </Button>
        {yes.map((s) => {
          const who = seatName(view, s);
          return (
            <Button
              key={s}
              variant="confirm"
              className={`grow ${stacked ? 'flex-col gap-0 px-0.5 text-xs' : ''}`}
              aria-label={t('trade.confirmWith', { name: who })}
              onClick={() => {
                run({ type: 'CONFIRM_TRADE', tradeId: offer.id, with: s });
              }}
            >
              {stacked ? (
                <>
                  <span>{t('trade.with')}</span>
                  <span className="w-full truncate">{who}</span>
                </>
              ) : (
                <span className="line-clamp-2">{t('trade.confirmWith', { name: who })}</span>
              )}
            </Button>
          );
        })}
      </>
    ),
  };
}
