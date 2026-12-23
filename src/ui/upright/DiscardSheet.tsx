import type { Action, GameHints, GameView, Resource } from '@/engine';
import { t } from '@/i18n';
import { Dialog } from '../components/Dialog';
import { DiscardPanel } from '../game/DiscardPanel';

/** A 7 with too many cards in hand: half of them have to go. */
export function DiscardSheet(props: {
  view: GameView;
  hints: GameHints;
  run: (action: Action) => void;
  chosen: Readonly<Record<Resource, number>>;
  onChoose: (resource: Resource, n: number) => void;
}) {
  return (
    <Dialog game title={t('discard.title')}>
      <DiscardPanel {...props} />
    </Dialog>
  );
}
