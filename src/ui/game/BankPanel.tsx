import type { GameView } from '@/engine';
import { t } from '@/i18n';
import { ResourceChip } from '../components/ResourceChip';
import { RESOURCE_LIST } from './format';

export function BankPanel({ view }: { view: GameView }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-lg">{t('bank.title')}</h3>
      <ul className="flex flex-wrap gap-3" data-testid="bank">
        {RESOURCE_LIST.map((r) => (
          <li key={r}>
            <ResourceChip terrain={r} count={view.bankCounts[r]} />
          </li>
        ))}
      </ul>
      <p>{t('bank.deck', { n: view.devDeckCount })}</p>
    </section>
  );
}
