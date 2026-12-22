import type { GameView } from '@/engine';
import { t } from '@/i18n';
import type { GameSummary } from '@/session';
import { PointsChart } from './PointsChart';
import { Count, SeatTable, Section } from './SummaryTable';
import { durationText, standings } from './summary';

export function SummaryStandings({ view, summary }: { view: GameView; summary: GameSummary }) {
  const { stats, durationMs } = summary;
  const list = standings(view);
  const seats = list.map((s) => s.seat);
  const points = (seat: (typeof seats)[number]) => stats.seats[seat]?.points;
  const [first, second] = list;
  const lead = (first?.total ?? 0) - (second?.total ?? 0);
  const facts: [string, string][] = [
    [t('sum.turns'), String(stats.turns)],
    [t('sum.time'), durationText(durationMs)],
    [t('sum.lead'), lead > 0 ? t(lead === 1 ? 'sum.leadOne' : 'sum.leadBy', { n: lead }) : '0'],
  ];
  return (
    <>
      <ul className="sum-facts">
        {facts.map(([label, value]) => (
          <li key={label} className="card-row">
            <span className="text-xs">{label}</span>
            <span className="font-extrabold">{value}</span>
          </li>
        ))}
      </ul>
      <Section title={t('sum.points')} help={t('sum.points.help')}>
        <SeatTable
          view={view}
          seats={seats}
          label={t('sum.points')}
          columns={[
            {
              id: 'settlements',
              label: t('score.settlements'),
              art: 'settlement',
              cell: (s) => <Count n={points(s)?.settlements ?? 0} />,
            },
            {
              id: 'cities',
              label: t('score.cities'),
              art: 'city',
              cell: (s) => <Count n={2 * (points(s)?.cities ?? 0)} />,
            },
            {
              id: 'road',
              label: t('players.longestRoad'),
              art: 'road',
              cell: (s) => <Count n={points(s)?.longestRoad === true ? 2 : 0} />,
            },
            {
              id: 'army',
              label: t('players.largestArmy'),
              art: 'knight',
              cell: (s) => <Count n={points(s)?.largestArmy === true ? 2 : 0} />,
            },
            {
              id: 'cards',
              label: t('sum.pointCards'),
              art: 'trophy',
              cell: (s) => <Count n={points(s)?.hiddenCards ?? 0} />,
            },
            {
              id: 'total',
              label: t('score.total'),
              art: 'star',
              strong: true,
              cell: (s) => points(s)?.total ?? 0,
            },
          ]}
        />
      </Section>
      <Section title={t('sum.race')} help={t('sum.race.help')}>
        <PointsChart view={view} stats={stats} />
      </Section>
    </>
  );
}
