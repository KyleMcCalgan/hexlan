import type { GameHints, GameView } from '@/engine';
import { t } from '@/i18n';
import { Button } from '../components/Button';
import { whyNot } from './CostsPanel';

/** A plus beside the card stack that buys a development card at once (D-109). */
export function BuyCard({
  view,
  hints,
  onBuy,
  onUnavailable,
}: {
  view: GameView;
  hints: GameHints;
  onBuy: () => void;
  onUnavailable: (reason: string) => void;
}) {
  return (
    <Button
      variant="confirm"
      className="buy-card"
      aria-label={t('build.do.devCard')}
      disabledReason={whyNot(view, hints, 'devCard')}
      onUnavailable={onUnavailable}
      onClick={onBuy}
    >
      <span aria-hidden="true">+</span>
    </Button>
  );
}
