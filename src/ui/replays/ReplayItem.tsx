import type { ReactNode } from 'react';
import { t } from '@/i18n';
import { useReplayStore } from '@/stores';
import { Art } from '../art';
import { SeatBadge } from '../board/SeatMarker';
import { colourIndex } from '../game/format';
import { ReplayPicture } from './ReplayPicture';
import { titleOf, whereText, type ListedGame } from './replay-text';

/** One finished game, as a card with its picture or as a short row. A tap anywhere on it but its buttons watches it. */
export function ReplayItem({
  game,
  card,
  onWatch,
  onOptions,
}: {
  game: ListedGame;
  card: boolean;
  onWatch: () => void;
  onOptions: () => void;
}) {
  const setKept = useReplayStore((s) => s.setKept);
  const title = titleOf(game);
  // It takes the taps of the whole card or row.
  const watch = (children: ReactNode) => (
    <button
      type="button"
      className="replay-watch"
      aria-label={t('replays.watchGame', { title })}
      data-watch={game.gameId}
      onClick={onWatch}
    >
      {children}
    </button>
  );
  const details = (
    <>
      <ul className="replay-players">
        {game.players.map((p) => {
          const won = p.seat === game.winner;
          return (
            <li key={p.seat} data-winner={won || undefined}>
              <SeatBadge seat={colourIndex(p.colour)} paint={p.paint} size={14} />
              <span className="replay-name">{p.name}</span>
              {won ? (
                <span role="img" aria-label={t('replays.won', { name: p.name })}>
                  <Art name="trophy" size={14} />
                </span>
              ) : null}
              <span className="replay-points">
                <span aria-hidden="true">{p.points}</span>
                <span className="sr-only">{t('replays.points', { n: p.points })}</span>
              </span>
            </li>
          );
        })}
      </ul>
      <p className="replay-where">{whereText(game)}</p>
    </>
  );
  const star = (
    <button
      type="button"
      className="map-star"
      aria-pressed={game.kept}
      aria-label={t('replays.keepOf', { title })}
      onClick={() => {
        setKept(game.gameId, !game.kept);
      }}
    >
      <Art name="star" size={26} />
    </button>
  );
  const more = (
    <button
      type="button"
      className="replay-more"
      aria-haspopup="dialog"
      aria-label={t('replays.options', { title })}
      data-more={game.gameId}
      onClick={onOptions}
    >
      <span aria-hidden="true">⋯</span>
    </button>
  );
  return card ? (
    <li className="card-row replay-card">
      {watch(
        <span className="replay-picture">
          <ReplayPicture game={game} />
          <span className="replay-play">
            <Art name="play" size={18} />
          </span>
        </span>,
      )}
      <div className="replay-head">
        <span className="replay-title">{title}</span>
        {more}
      </div>
      {details}
      {star}
    </li>
  ) : (
    <li className="card-row replay-row">
      <div className="min-w-0">
        {watch(<span className="replay-title">{title}</span>)}
        {details}
      </div>
      {star}
      {more}
    </li>
  );
}
