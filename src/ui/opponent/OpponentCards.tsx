import { useId } from 'react';
import { t } from '@/i18n';
import { COMPUTER_PLAYERS, type BotLevel } from '@/session';
import { useHistoryStore, useProfileStore } from '@/stores';
import { Art } from '../art';
import { OpponentPortrait } from '../art/Opponent';
import { rivalries } from '../leaderboard/count';

const LEVELS: readonly BotLevel[] = ['relaxed', 'sharp'];

/** The two opponents side by side, one of them chosen. With games against one, the score stands under it. */
export function OpponentCards({
  value,
  onChange,
}: {
  value: BotLevel;
  onChange: (level: BotLevel) => void;
}) {
  const name = useId();
  const games = useHistoryStore((s) => s.games);
  const me = useProfileStore((s) => s.playerId);
  const played = rivalries(games, me);
  return (
    <fieldset className="opponent-cards" aria-label={t('computer.opponent')}>
      {LEVELS.map((level) => {
        const [mine, theirs] = played.find((r) => r.key === COMPUTER_PLAYERS[level])?.players ?? [];
        return (
          <label key={level} className="card-row opponent-card" data-testid={`opponent-${level}`}>
            <input
              type="radio"
              name={name}
              value={level}
              checked={value === level}
              aria-label={t(`computer.${level}`)}
              aria-describedby={`${name}-${level}`}
              onChange={() => {
                onChange(level);
              }}
            />
            <span className="opponent-tick" aria-hidden="true">
              <Art name="check" size={18} />
            </span>
            <OpponentPortrait level={level} size={64} />
            <span className="opponent-name">{t(`computer.${level}`)}</span>
            <span id={`${name}-${level}`} className="opponent-about">
              {t(`computer.about.${level}`)}
              {mine === undefined || theirs === undefined ? null : (
                <span className="opponent-score">
                  {t('computer.score', {
                    a: mine.wins,
                    b: theirs.wins,
                    name: t(`computer.${level}`),
                  })}
                </span>
              )}
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}
