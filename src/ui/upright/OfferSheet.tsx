import type { Action, GameView, SeatId, TradeOffer } from '@/engine';
import { t } from '@/i18n';
import { Art } from '../art';
import { SeatBadge } from '../board/SeatMarker';
import { Button } from '../components/Button';
import { bundleText, colourIndex, seatName } from '../game/format';
import { Swap } from '../game/OfferCard';
import { lacking } from '../game/trade';
import { HandRow } from './HandRow';
import { Sheet } from './Sheet';

/** Somebody offers this player a trade. */
export function OfferSheet({
  view,
  offer,
  me,
  run,
  error,
}: {
  view: GameView;
  offer: TradeOffer;
  me: SeatId;
  run: (action: Action) => void;
  /** Why the host refused the last answer. */
  error: string | null;
}) {
  const hand = view.me?.hand;
  const name = seatName(view, offer.from);
  const answered = offer.responses[me] !== undefined;
  const short = hand === undefined || answered ? null : lacking(hand, offer.want);
  const answer = (accept: boolean) => () => {
    run({ type: 'RESPOND_TRADE', tradeId: offer.id, accept });
  };
  return (
    <Sheet
      title={
        <span className="flex items-center gap-1.5">
          <SeatBadge seat={colourIndex(view.seats[offer.from]?.colour ?? 'c1')} size={22} onDark />
          <span className="truncate">{t('trade.offers', { name })}</span>
        </span>
      }
      testId="incoming-offer"
      hand={
        <HandRow
          view={view}
          label={(r, n) => t('upright.inHand', { resource: t(`resource.${r}`), n })}
          onTap={() => undefined}
        />
      }
      actions={
        answered ? (
          <p role="status" className="grow text-center font-bold">
            {t('trade.youAccepted', { name })}
          </p>
        ) : (
          <>
            <Button variant="danger" className="grow" onClick={answer(false)}>
              <Art name="cross" size={16} />
              {t('trade.decline')}
            </Button>
            <Button
              variant="confirm"
              className="grow"
              disabledReason={short === null ? undefined : t('trade.lacking', { cards: short })}
              onUnavailable={() => undefined}
              onClick={answer(true)}
            >
              <Art name="check" size={18} />
              {t('trade.accept')}
            </Button>
          </>
        )
      }
    >
      {/* Seen from this player's side: what they would get comes first, as in the offer itself. */}
      <div className="flex">
        <Swap
          left={offer.give}
          right={offer.want}
          labels={[t('trade.offerWant'), t('trade.offerGive')]}
          says={t('trade.incoming', {
            name,
            give: bundleText(offer.give),
            want: bundleText(offer.want),
          })}
        />
      </div>
      {error === null ? null : (
        <p role="alert" className="text-center text-sm font-bold text-bad">
          {error}
        </p>
      )}
      {short === null ? null : (
        <p className="text-center text-sm font-bold text-bad">
          {t('trade.lacking', { cards: short })}
        </p>
      )}
    </Sheet>
  );
}
