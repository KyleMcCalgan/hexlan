import { useMemo } from 'react';
import { t } from '@/i18n';
import { useHistoryStore, useProfileStore, useScreenStore, useSessionStore } from '@/stores';
import { Art } from '../art';
import { rivalries } from './count';
import { ScoreLine } from './ScoreLine';

/** The way from Home to the leaderboard, with the score against the main opponent, always a person (D-105). Hidden on a brand-new device. */
export function LeaderboardButton() {
  const navigate = useScreenStore((s) => s.navigate);
  const games = useHistoryStore((s) => s.games);
  const me = useProfileStore((s) => s.playerId);
  const name = useSessionStore((s) => s.playerName).trim();
  const main = useMemo(
    () => rivalries(games, me, name).find((r) => !r.computer && !r.seas),
    [games, me, name],
  );
  if (name === '' && main === undefined) return null;
  return (
    <button
      type="button"
      className="card-row tally-button"
      onClick={() => {
        navigate('leaderboard');
      }}
    >
      <Art name="trophy" size={34} />
      <span className="flex min-w-0 grow flex-col text-left">
        <span className="tally-name">{t('leaderboard.title')}</span>
        {main === undefined ? null : <ScoreLine rivalry={main} />}
      </span>
      <Art name="chevron" size={18} />
    </button>
  );
}
