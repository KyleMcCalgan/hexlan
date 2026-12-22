import { useId, useState } from 'react';
import type { GameView } from '@/engine';
import { t } from '@/i18n';
import type { GameSummary } from '@/session';
import { Dialog } from '../components/Dialog';
import { SummaryCards } from './SummaryCards';
import { SummaryDice } from './SummaryDice';
import { SummaryPlay } from './SummaryPlay';
import { SummaryStandings } from './SummaryStandings';

const TABS = ['standings', 'dice', 'cards', 'play'] as const;
type Tab = (typeof TABS)[number];

/** The whole game in numbers, on four pages. Everybody sees the same ones (D-073). */
export function SummaryDialog({
  view,
  summary,
  onClose,
}: {
  view: GameView;
  summary: GameSummary;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<Tab>('standings');
  const name = useId();
  const { stats } = summary;
  return (
    <Dialog full title={t('sum.title')} onClose={onClose} testId="summary">
      <fieldset className="sum-tabs">
        <legend className="sr-only">{t('sum.pages')}</legend>
        {TABS.map((id) => (
          <label key={id} className="tile min-h-12 px-2 text-sm">
            <input
              type="radio"
              name={name}
              checked={tab === id}
              onChange={(e) => {
                e.target.closest('.dialog-body')?.scrollTo(0, 0);
                setTab(id);
              }}
            />
            {t(`sum.tab.${id}`)}
          </label>
        ))}
      </fieldset>
      {tab === 'standings' ? (
        <SummaryStandings view={view} summary={summary} />
      ) : tab === 'dice' ? (
        <SummaryDice view={view} stats={stats} />
      ) : tab === 'cards' ? (
        <SummaryCards view={view} stats={stats} />
      ) : (
        <SummaryPlay view={view} stats={stats} />
      )}
    </Dialog>
  );
}
