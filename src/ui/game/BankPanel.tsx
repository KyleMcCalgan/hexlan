import type { GameView } from '@/engine';
import { t } from '@/i18n';
import { Art } from '../art';
import { RESOURCE_LIST } from './format';

/** What is left in the bank and in the development deck. */
export function BankPanel({ view }: { view: GameView }) {
  return (
    <section className="card-row flex flex-col gap-1.5 px-3 py-2">
      <h3 className="text-lg">{t('bank.title')}</h3>
      <ul className="flex flex-wrap gap-1.5" data-testid="bank">
        {RESOURCE_LIST.map((r) => (
          <li key={r} className="chip">
            <Art name={r} size={22} />
            <span className="sr-only">{t(`resource.${r}`)}</span>
            {view.bankCounts[r]}
          </li>
        ))}
      </ul>
      <p className="flex items-center gap-1 text-sm font-bold">
        <Art name="cards" size={22} />
        {t('bank.deck', { n: view.devDeckCount })}
      </p>
    </section>
  );
}
