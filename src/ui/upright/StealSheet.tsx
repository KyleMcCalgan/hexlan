import type { Action, GameHints, GameView } from '@/engine';
import { t } from '@/i18n';
import { Dialog } from '../components/Dialog';
import { StealPanel } from '../game/StealPanel';

/** The robber stands beside several players: whom to take a card from. */
export function StealSheet(props: {
  view: GameView;
  hints: GameHints;
  run: (action: Action) => void;
}) {
  return (
    <Dialog game title={t('steal.title')}>
      <StealPanel {...props} />
    </Dialog>
  );
}
