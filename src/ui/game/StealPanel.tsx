import type { Action, GameHints, GameView } from '@/engine';
import { t } from '@/i18n';
import { Button } from '../components/Button';
import { Panel } from '../components/Panel';
import { seatName } from './format';

export function StealPanel({
  view,
  hints,
  run,
}: {
  view: GameView;
  hints: GameHints;
  run: (action: Action) => void;
}) {
  if (hints.stealTargets.length === 0) return null;
  return (
    <Panel title={t('steal.title')}>
      <div className="flex flex-wrap gap-2" data-testid="steal">
        {hints.stealTargets.map((s) => (
          <Button
            key={s}
            variant="primary"
            onClick={() => {
              run({ type: 'STEAL_FROM', seat: s });
            }}
          >
            {t('steal.from', { name: seatName(view, s), count: view.seats[s]?.handCount ?? 0 })}
          </Button>
        ))}
      </div>
    </Panel>
  );
}
