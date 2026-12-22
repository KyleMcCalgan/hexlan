import type { GameView } from '@/engine';
import { t } from '@/i18n';
import type { GameSummary } from '@/session';
import { Art, type ArtName } from '../art';
import { Button } from '../components/Button';
import { Dialog } from '../components/Dialog';
import { seatName } from './format';
import { SeatLabel } from './SeatLabel';
import { highlights, standings, type HighlightId } from './summary';

const PICTURE: Record<HighlightId, ArtName> = {
  lucky: 'star',
  robbed: 'robber',
  trader: 'trade',
  blocked: 'lock',
  sevens: 'hand',
  builder: 'settlement',
};

/** Somebody has won: who, with how many points, and a few things worth telling about the game. */
export function WonDialog({
  view,
  summary,
  note,
  onSummary,
  onHome,
  onClose,
}: {
  view: GameView;
  /** Null for the moment until the host's totals are here. */
  summary: GameSummary | null;
  /** Something that happened to the connection after the end. */
  note: string | null;
  onSummary: () => void;
  onHome: () => void;
  onClose: () => void;
}) {
  if (view.winner === null) return null;
  const list = standings(view);
  const mine = view.winner === view.forSeat;
  const hidden = list.filter((s) => s.hidden > 0);
  return (
    <Dialog
      wide
      gold
      title={mine ? t('end.youWin') : t('end.wins', { name: seatName(view, view.winner) })}
      onClose={onClose}
      testId="end"
    >
      <div className="won-trophy" aria-hidden="true">
        <Art name="trophy" size={74} />
      </div>
      <ul className="won-scores">
        {list.map((s) => (
          <li key={s.seat} className="card-row" data-first={s.rank === 1}>
            <SeatLabel view={view} seat={s.seat} />
            <span className="font-display text-2xl leading-none">
              <span className="sr-only">{t('players.points', { n: s.total })}</span>
              <span aria-hidden="true">{s.total}</span>
            </span>
          </li>
        ))}
      </ul>
      {hidden.length === 0 ? null : (
        <p className="flex items-center justify-center gap-1 text-sm font-bold">
          <Art name="cards" size={22} />
          {t('end.revealed', {
            list: hidden.map((s) => `${seatName(view, s.seat)} +${String(s.hidden)}`).join(', '),
          })}
        </p>
      )}
      {summary === null ? null : (
        <ul className="won-notes">
          {highlights(summary.stats, view.seatOrder).map((h) => (
            <li key={h.id}>
              <Art name={PICTURE[h.id]} size={26} />
              <span className="min-w-0">
                <span className="block text-xs">{t(`end.best.${h.id}`)}</span>
                <SeatLabel view={view} seat={h.seat} size={16} />
                <span className="block text-xs">
                  {t(`end.best.${h.id}.value`, { n: Math.round(h.value) })}
                </span>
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
      <div className="flex flex-wrap justify-center gap-2">
        {summary === null ? null : (
          <Button variant="primary" onClick={onSummary}>
            {t('end.summary')}
          </Button>
        )}
        <Button onClick={onHome}>{t('end.home')}</Button>
      </div>
    </Dialog>
  );
}
