import { useId, useRef, useState } from 'react';
import type { GameView } from '@/engine';
import { t } from '@/i18n';
import type { GameSummary } from '@/session';
import { Art, type ArtName } from '../art';
import { Dialog } from '../components/Dialog';
import { RacePage } from './PointsChart';
import { DicePage } from './SummaryDice';
import { MomentsPage } from './SummaryMoments';
import { BuildsPage, CardsPage, DevCardsPage, PointsPage } from './SummaryPages';
import { RobberPage } from './SummaryRobber';
import { TimePage } from './SummaryTime';
import { TradingPage } from './SummaryTrading';
import { st } from './summary-text';
import '../theme/summary.css';

const PAGES = [
  ['points', 'star'],
  ['race', 'race'],
  ['dice', 'dice'],
  ['cards', 'hand'],
  ['robber', 'robber'],
  ['dev', 'cards'],
  ['built', 'build'],
  ['trading', 'trade'],
  ['moments', 'trophy'],
  ['time', 'clock'],
] as const satisfies readonly (readonly [string, ArtName])[];
type PageId = (typeof PAGES)[number][0];

/** How far a finger has to travel sideways to turn the page. */
const SWIPE = 50;

/**
 * The whole game in pictures, one subject on each page and nothing to scroll on a phone held sideways. The pages
 * hang at the left like the resource tokens during the game; a swipe turns them too.
 */
export function SummaryDialog({
  view,
  summary,
  onClose,
}: {
  view: GameView;
  summary: GameSummary;
  onClose: () => void;
}) {
  const [page, setPage] = useState<PageId>('points');
  const name = useId();
  const touch = useRef<{ x: number; y: number } | null>(null);
  const { stats, times } = summary;
  // A game begun before the app kept the time has none.
  const pages = PAGES.filter(([id]) => id !== 'time' || times !== null);
  const turn = (by: number) => {
    const next = pages[pages.findIndex(([id]) => id === page) + by];
    if (next !== undefined) setPage(next[0]);
  };
  return (
    <Dialog
      full
      title={st(`page.${page}`)}
      onClose={onClose}
      testId="summary"
      rail={
        <fieldset className="recap-rail">
          <legend className="sr-only">{t('sum.pages')}</legend>
          {pages.map(([id, art]) => (
            <label key={id}>
              <input
                type="radio"
                name={name}
                checked={page === id}
                onChange={() => {
                  setPage(id);
                }}
              />
              <span className="pill">
                <Art name={art} size={26} />
                <span>{st(`tab.${id}`)}</span>
              </span>
            </label>
          ))}
        </fieldset>
      }
    >
      <div
        key={page}
        className="recap-page"
        onTouchStart={(e) => {
          const finger = e.touches.item(0);
          touch.current =
            finger === null || e.touches.length > 1
              ? null
              : { x: finger.clientX, y: finger.clientY };
        }}
        onTouchEnd={(e) => {
          const finger = e.changedTouches.item(0);
          const from = touch.current;
          touch.current = null;
          if (from === null || finger === null) return;
          const [dx, dy] = [finger.clientX - from.x, finger.clientY - from.y];
          if (Math.abs(dx) > SWIPE && Math.abs(dx) > 2 * Math.abs(dy)) turn(dx < 0 ? 1 : -1);
        }}
      >
        {page === 'points' ? (
          <PointsPage view={view} summary={summary} />
        ) : page === 'race' ? (
          <RacePage view={view} stats={stats} />
        ) : page === 'dice' ? (
          <DicePage view={view} stats={stats} />
        ) : page === 'cards' ? (
          <CardsPage view={view} stats={stats} />
        ) : page === 'robber' ? (
          <RobberPage view={view} stats={stats} />
        ) : page === 'dev' ? (
          <DevCardsPage view={view} stats={stats} />
        ) : page === 'built' ? (
          <BuildsPage view={view} stats={stats} />
        ) : page === 'trading' ? (
          <TradingPage view={view} stats={stats} />
        ) : page === 'moments' ? (
          <MomentsPage view={view} stats={stats} />
        ) : times === null ? null : (
          <TimePage view={view} times={times} />
        )}
      </div>
    </Dialog>
  );
}
