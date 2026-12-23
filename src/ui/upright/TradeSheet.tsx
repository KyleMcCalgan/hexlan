import type { Action, GameHints, GameView } from '@/engine';
import { t } from '@/i18n';
import { Dialog } from '../components/Dialog';
import { TradePanel } from '../game/TradePanel';
import type { TradeForm } from '../game/trade';

/** Offers to the other players and trades with the bank, on the player's own turn. */
export function TradeSheet({
  onClose,
  ...panel
}: {
  view: GameView;
  hints: GameHints;
  run: (action: Action) => void;
  form: TradeForm;
  onForm: (change: Partial<TradeForm>) => void;
  /** Why the host refused the last try. */
  error: string | null;
  onClose: () => void;
}) {
  return (
    <Dialog game wide title={t('trade.title')} onClose={onClose}>
      <TradePanel {...panel} />
    </Dialog>
  );
}
