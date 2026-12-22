import type { GameView } from '@/engine';
import { t } from '@/i18n';
import { Panel } from '../components/Panel';
import { ResourceChip } from '../components/ResourceChip';
import { RESOURCE_LIST } from './format';

export function HandPanel({ view }: { view: GameView }) {
  return (
    <>
      {view.me === undefined ? null : (
        <Panel title={t('hand.title')}>
          <ul className="flex flex-wrap gap-3" data-testid="hand">
            {RESOURCE_LIST.map((r) => (
              <li key={r} data-testid={`hand-${r}`}>
                <ResourceChip terrain={r} count={view.me?.hand[r] ?? 0} />
              </li>
            ))}
          </ul>
          <p>{t('hand.points', { n: view.me.totalVp })}</p>
        </Panel>
      )}
    </>
  );
}

export function BankPanel({ view }: { view: GameView }) {
  return (
    <>
      <Panel title={t('bank.title')}>
        <ul className="flex flex-wrap gap-3" data-testid="bank">
          {RESOURCE_LIST.map((r) => (
            <li key={r}>
              <ResourceChip terrain={r} count={view.bankCounts[r]} />
            </li>
          ))}
        </ul>
        <p>{t('bank.deck', { n: view.devDeckCount })}</p>
      </Panel>
    </>
  );
}
