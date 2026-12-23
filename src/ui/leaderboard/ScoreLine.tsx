import { Fragment } from 'react';
import { t } from '@/i18n';
import { SeatBadge } from '../board/SeatMarker';
import { colourIndex } from '../game/format';
import type { Rivalry } from './count';

/** The running score in one line: "Ann 7 : 5 Bo", or name and wins of each for more than two. */
export function ScoreLine({ rivalry }: { rivalry: Rivalry }) {
  const [a, b] = rivalry.players;
  if (rivalry.players.length === 2 && a !== undefined && b !== undefined)
    return (
      <span className="tally-line">
        <SeatBadge seat={colourIndex(a.colour)} paint={a.paint} size={18} />
        <span className="truncate">{a.name}</span>
        <span className="tally-number">{t('leaderboard.pair', { a: a.wins, b: b.wins })}</span>
        <span className="truncate">{b.name}</span>
        <SeatBadge seat={colourIndex(b.colour)} paint={b.paint} size={18} />
      </span>
    );
  return (
    <span className="tally-line">
      {rivalry.players.map((p) => (
        <Fragment key={p.id}>
          <SeatBadge seat={colourIndex(p.colour)} paint={p.paint} size={18} />
          <span className="truncate">{p.name}</span>
          <span className="tally-number">{p.wins}</span>
        </Fragment>
      ))}
    </span>
  );
}
