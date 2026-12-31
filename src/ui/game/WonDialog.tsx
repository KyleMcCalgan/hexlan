import type { ReactNode } from 'react';
import type { GameView } from '@/engine';
import { t } from '@/i18n';
import type { GameSummary } from '@/session';
import { useHistoryStore, useScreenStore } from '@/stores';
import { Art, type ArtName } from '../art';
import { EarnedBadges } from '../badges/on-demand';
import { SeatBadge } from '../board/SeatMarker';
import { Button } from '../components/Button';
import { Dialog } from '../components/Dialog';
import { rivalryOf } from '../leaderboard/count';
import { ScoreLine } from '../leaderboard/ScoreLine';
import { KeepMap } from '../maps/KeepMap';
import { colourIndex, seatName } from './format';
import { SeatLabel } from './SeatLabel';
import { highlights, signed, standings, type HighlightId } from './summary';

const PICTURE: Record<HighlightId, ArtName> = {
  lucky: 'star',
  robbed: 'hand',
  trader: 'trade',
  blocked: 'robber',
  sevens: 'dice',
  builder: 'settlement',
};

/** The cup between its laurels, in front of rays and a few sparks. It stands on the ribbon with the name. */
function Cup() {
  return (
    <div className="won-cup" aria-hidden="true">
      <Art name="laurel" size={90} />
      <Art name="trophy" size={50} className="won-trophy" />
      {[0, 1, 2, 3].map((i) => (
        <svg key={i} className="spark" viewBox="-10 -10 20 20" width="18" height="18">
          <path d="M0-10Q1.500-1.500 10 0 1.500 1.500 0 10-1.500 1.500-10 0-1.500-1.500 0-10z" />
        </svg>
      ))}
    </div>
  );
}

/** The score over all games between these players, this one included; it leads to the leaderboard. */
function RunningScore({ view, summary }: { view: GameView; summary: GameSummary }) {
  const navigate = useScreenStore((s) => s.navigate);
  const games = useHistoryStore((s) => s.games);
  const { record } = summary;
  const me = record.players.find((p) => p.seat === view.forSeat)?.playerId ?? null;
  const rivalry = rivalryOf(games, record, me);
  if (rivalry === null) return null;
  return (
    <div className="won-tally">
      <button
        type="button"
        className="card-row tally-button"
        data-testid="running-score"
        onClick={() => {
          navigate('leaderboard');
        }}
      >
        <Art name="trophy" size={24} />
        <span className="sr-only">{t('leaderboard.title')}: </span>
        <ScoreLine rivalry={rivalry} />
        <Art name="chevron" size={14} />
      </button>
    </div>
  );
}

/** Somebody has won: who, with how many points, and a few things worth telling about the game. */
export function WonDialog({
  view,
  summary,
  note,
  onSummary,
  onHome,
  onClose,
  onPlayAgain,
  againLabel,
  corner,
  children,
}: {
  view: GameView;
  /** Null for the moment until the host's totals are here. */
  summary: GameSummary | null;
  /** Something that happened to the connection after the end. */
  note: string | null;
  onSummary: () => void;
  onHome: () => void;
  onClose: () => void;
  /** Against the computer: another game at once. It is then the main thing to do. */
  onPlayAgain?: () => void;
  againLabel?: string;
  /** The button for the emotes. */
  corner?: ReactNode;
  /** Under the scores: how it went on the daily island. */
  children?: ReactNode;
}) {
  if (view.winner === null) return null;
  const list = standings(view);
  const mine = view.winner === view.forSeat;
  const { map } = view.config.board;
  const hidden = list.filter((s) => s.hidden > 0);
  return (
    <Dialog
      wide
      crown={<Cup />}
      title={
        <>
          <SeatBadge seat={colourIndex(view.seats[view.winner]?.colour ?? 'c1')} size={30} />
          <span className="truncate">
            {mine ? t('end.youWin') : t('end.wins', { name: seatName(view, view.winner) })}
          </span>
        </>
      }
      onClose={onClose}
      corner={corner}
      testId="end"
    >
      <ul className="won-scores">
        {list.map((s) => (
          <li key={s.seat} className="card-row" data-first={s.seat === view.winner}>
            <SeatLabel view={view} seat={s.seat} size={22} />
            <span className="sr-only">{t('players.points', { n: s.total })}</span>
            <span className="won-points" aria-hidden="true">
              {s.total}
            </span>
          </li>
        ))}
      </ul>
      {children}
      {summary === null ? null : <EarnedBadges view={view} summary={summary} />}
      {hidden.length === 0 ? null : (
        <p className="flex items-center justify-center gap-1.5 text-sm font-bold">
          <Art name="cards" size={24} />
          {t('end.revealed', {
            list: hidden.map((s) => `${seatName(view, s.seat)} +${String(s.hidden)}`).join(', '),
          })}
        </p>
      )}
      {summary === null ? null : (
        <ul className="won-notes">
          {highlights(summary.stats, view.seatOrder).map((h) => (
            <li key={h.id}>
              <Art name={PICTURE[h.id]} size={28} />
              <span className="min-w-0 grow">
                <span className="block text-xs">{t(`end.best.${h.id}`)}</span>
                <SeatLabel view={view} seat={h.seat} size={16} />
              </span>
              <span className="count" aria-hidden="true">
                {h.id === 'lucky' ? signed(Math.round(h.value)) : h.value}
              </span>
              <span className="sr-only">
                {t(`end.best.${h.id}.value`, { n: Math.round(h.value) })}
              </span>
            </li>
          ))}
        </ul>
      )}
      {note === null ? null : (
        <p role="status" className="text-center text-sm">
          {note}
        </p>
      )}
      {map === undefined ? null : (
        <div className="won-map">
          <KeepMap map={map} />
        </div>
      )}
      <div className="won-actions" data-again={onPlayAgain !== undefined}>
        {summary === null ? null : <RunningScore view={view} summary={summary} />}
        {onPlayAgain === undefined ? null : (
          <Button variant="primary" className="won-more text-lg" onClick={onPlayAgain}>
            {againLabel ?? t('computer.again')}
          </Button>
        )}
        {summary === null ? null : (
          <Button
            variant={onPlayAgain === undefined ? 'primary' : 'secondary'}
            className={onPlayAgain === undefined ? 'won-more text-lg' : 'text-lg'}
            onClick={onSummary}
          >
            {t('end.summary')}
          </Button>
        )}
        <Button className="text-lg" onClick={onHome}>
          {t('end.home')}
        </Button>
      </div>
    </Dialog>
  );
}
