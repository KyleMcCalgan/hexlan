import type { Action, GameView, Resource, SeatId, TradeOffer } from '@/engine';
import { t } from '@/i18n';
import { Art } from '../art';
import { SeatBadge } from '../board/SeatMarker';
import { Button } from '../components/Button';
import { RESOURCE_LIST, bundleText, colourIndex, seatName } from './format';
import { lacking } from './trade';

type Bundle = Partial<Record<Resource, number>>;

function Cards({ cards }: { cards: Bundle }) {
  const kinds = RESOURCE_LIST.filter((r) => (cards[r] ?? 0) > 0);
  return (
    <span className="flex flex-wrap items-center justify-center gap-x-2 font-extrabold">
      {kinds.map((r) => (
        <span key={r} className="inline-flex items-center gap-0.5">
          {cards[r]}
          <Art name={r} size={28} />
        </span>
      ))}
    </span>
  );
}

/** The cards on both sides of an offer, with an arrow between them. `says` is the same in words. */
export function Swap({
  left,
  right,
  labels,
  says,
}: {
  left: Bundle;
  right: Bundle;
  labels?: [string, string];
  says: string;
}) {
  const side = (cards: Bundle, label: string | undefined) => (
    <span className="card-row flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center px-1 py-0.5">
      {label === undefined ? null : <span className="text-xs font-bold">{label}</span>}
      <Cards cards={cards} />
    </span>
  );
  return (
    <div className="min-w-0 grow">
      <p className="sr-only">{says}</p>
      <div className="flex items-stretch gap-1" aria-hidden="true">
        {side(left, labels?.[0])}
        <Art name="arrow" size={24} className="shrink-0 self-center" />
        {side(right, labels?.[1])}
      </div>
    </div>
  );
}

/**
 * Somebody offers this player a trade. The card stands beside the board instead of over it, so the player can look
 * at the board and at their cards before answering.
 */
export function OfferCard({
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
  error: string | null;
}) {
  const hand = view.me?.hand;
  const name = seatName(view, offer.from);
  const short = hand === undefined ? null : lacking(hand, offer.want);
  const answered = offer.responses[me] !== undefined;
  const answer = (accept: boolean) => () => {
    run({ type: 'RESPOND_TRADE', tradeId: offer.id, accept });
  };
  return (
    <section
      className="callout w-60"
      aria-label={t('trade.offers', { name })}
      data-testid="incoming-offer"
    >
      <h2 className="flex items-center justify-center gap-1.5 text-base leading-tight">
        <SeatBadge seat={colourIndex(view.seats[offer.from]?.colour ?? 'c1')} size={26} />
        <span className="truncate">{t('trade.offers', { name })}</span>
      </h2>
      {/* Seen from this player's side: what they would get comes first, as in the offer itself. */}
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
      {error === null ? null : (
        <p role="alert" className="text-center text-sm font-bold text-bad">
          {error}
        </p>
      )}
      {answered ? (
        <p role="status" className="text-center text-sm font-bold">
          {t('trade.youAccepted', { name })}
        </p>
      ) : (
        <>
          {short === null ? null : (
            <p className="text-center text-sm font-bold text-bad">
              {t('trade.lacking', { cards: short })}
            </p>
          )}
          <div className="flex gap-1.5 *:flex-1">
            <Button
              variant="confirm"
              className="px-1"
              disabledReason={short === null ? undefined : t('trade.lacking', { cards: short })}
              onUnavailable={() => undefined}
              onClick={answer(true)}
            >
              <Art name="check" size={18} />
              {t('trade.accept')}
            </Button>
            <Button variant="danger" className="px-1" onClick={answer(false)}>
              <Art name="cross" size={16} />
              {t('trade.decline')}
            </Button>
          </div>
        </>
      )}
    </section>
  );
}
