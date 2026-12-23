import type { Action, GameView, SeatId, TradeOffer } from '@/engine';
import { OfferCard } from '../game/OfferCard';

/** Somebody offers this player a trade. */
export function OfferSheet(props: {
  view: GameView;
  offer: TradeOffer;
  me: SeatId;
  run: (action: Action) => void;
  /** Why the host refused the last answer. */
  error: string | null;
}) {
  return (
    <div className="up-dock items-center" data-board-avoid="">
      <OfferCard {...props} />
    </div>
  );
}
