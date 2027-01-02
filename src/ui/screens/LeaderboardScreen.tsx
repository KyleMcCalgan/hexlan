import { useEffect, useMemo, useState } from 'react';
import type { GameRecord } from '@/engine';
import { t } from '@/i18n';
import { useHistoryStore, useProfileStore, useScreenStore, useSessionStore } from '@/stores';
import { Art } from '../art';
import { SeatBadge } from '../board/SeatMarker';
import { Button } from '../components/Button';
import { MenuPage } from '../components/MenuPage';
import { colourIndex } from '../game/format';
import { durationText, signed } from '../game/summary';
import { rivalries, winnerId, type Rivalry, type Streak, type Tally } from '../leaderboard/count';
import { ScoreLine } from '../leaderboard/ScoreLine';

const LAST_GAMES = 5;
/** The latest moment a Date can hold; a record from another phone may say anything. */
const MAX_DATE = 8.64e15;

function dateText(ms: number): string {
  if (ms > MAX_DATE) return '';
  const date = new Date(ms);
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    ...(date.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }),
  }).format(date);
}

/** Who has won the most (D-081): the people played with most on top, everybody else and the computer folded below. */
export function LeaderboardScreen() {
  const navigate = useScreenStore((s) => s.navigate);
  const games = useHistoryStore((s) => s.games);
  const durable = useHistoryStore((s) => s.durable);
  const me = useProfileStore((s) => s.playerId);
  const name = useSessionStore((s) => s.playerName);
  const session = useSessionStore((s) => s.session);
  const all = useMemo(() => rivalries(games, me, name.trim()), [games, me, name]);
  const [main, ...others] = all.filter((r) => !r.computer && !r.seas);
  const computer = all.filter((r) => r.computer && !r.seas);
  const seas = all.filter((r) => r.seas);

  useEffect(() => {
    // Home may have been scrolled down to the button.
    window.scrollTo(0, 0);
  }, []);
  const back = () => {
    // From the winner screen it goes back there, also when the other player has left meanwhile.
    const over = session !== null && session.summary.get() !== null;
    navigate(over ? 'game' : 'home');
  };

  return (
    <MenuPage title={t('leaderboard.title')} wide testId="leaderboard" onBack={back}>
      {durable === false ? (
        <p role="status" className="menu-notice text-sm">
          {t('leaderboard.notKept')}
        </p>
      ) : null}
      {all.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-4 text-center" data-testid="no-games">
          <Art name="trophy" size={72} />
          <p className="text-lg font-extrabold">{t('leaderboard.empty')}</p>
          <p className="text-sm text-ink-700">{t('leaderboard.emptyHelp')}</p>
        </div>
      ) : null}
      {main === undefined ? null : <RivalryView rivalry={main} />}
      {others.length === 0 ? null : (
        <h2 className="group-title mt-1 mb-0">{t('leaderboard.others')}</h2>
      )}
      {others.map((r) => (
        <Folded key={r.key} rivalry={r} />
      ))}
      {computer.length === 0 ? null : (
        <h2 className="group-title mt-1 mb-0">{t('leaderboard.computer')}</h2>
      )}
      {computer.map((r) => (
        <Folded key={r.key} rivalry={r} />
      ))}
      {seas.length === 0 ? null : (
        <h2 className="group-title mt-1 mb-0">{t('leaderboard.seas')}</h2>
      )}
      {seas.map((r) => (
        <Folded key={r.key} rivalry={r} />
      ))}
    </MenuPage>
  );
}

function Folded({ rivalry }: { rivalry: Rivalry }) {
  return (
    <details className="fold">
      <summary>
        <ScoreLine rivalry={rivalry} />
        <Art name="chevron" size={18} />
      </summary>
      <div className="fold-body">
        <RivalryView rivalry={rivalry} />
      </div>
    </details>
  );
}

function RivalryView({ rivalry }: { rivalry: Rivalry }) {
  const [all, setAll] = useState(false);
  const most = Math.max(...rivalry.players.map((p) => p.wins));
  return (
    <section className="tally" data-testid="rivalry">
      <div className="tally-main">
        <ul className="tally-tiles" data-pair={rivalry.players.length === 2}>
          {rivalry.players.map((p) => (
            <li key={p.id} className="card-row" data-first={p.wins === most}>
              <span className="flex max-w-full min-w-0 items-center gap-1 font-extrabold">
                <SeatBadge seat={colourIndex(p.colour)} paint={p.paint} size={22} />
                <span className="truncate">{p.name}</span>
              </span>
              <span className="tally-wins" aria-hidden="true">
                {p.wins}
              </span>
              <span className="sr-only">{winsText(p.wins)}</span>
            </li>
          ))}
        </ul>
        <dl className="tally-facts">
          <div>
            <dt>{t('leaderboard.games')}</dt>
            <dd>{rivalry.games.length}</dd>
          </div>
          <div>
            <dt>{t('leaderboard.streak')}</dt>
            <dd>
              <StreakView rivalry={rivalry} streak={rivalry.current} />
            </dd>
          </div>
          <div>
            <dt>{t('leaderboard.longest')}</dt>
            <dd>
              <StreakView rivalry={rivalry} streak={rivalry.longest} />
            </dd>
          </div>
        </dl>
        <Totals players={rivalry.players} />
      </div>
      <div className="tally-last">
        <h2 className="group-title">{t('leaderboard.last')}</h2>
        <ol className="flex flex-col gap-1.5" data-testid="last-games">
          {rivalry.games.slice(0, all ? undefined : LAST_GAMES).map((game) => (
            <GameRow key={game.gameId} game={game} players={rivalry.players} />
          ))}
        </ol>
        {all || rivalry.games.length <= LAST_GAMES ? null : (
          <div className="text-center">
            <Button
              variant="quiet"
              onClick={() => {
                setAll(true);
              }}
            >
              {t('leaderboard.all')}
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}

const winsText = (n: number): string =>
  n === 1 ? t('leaderboard.win') : t('leaderboard.wins', { n });

function StreakView({ rivalry, streak }: { rivalry: Rivalry; streak: Streak }) {
  const who = rivalry.players.find((p) => p.id === streak.id);
  if (who === undefined) return null;
  return (
    <span className="inline-flex max-w-full items-center gap-1">
      <SeatBadge seat={colourIndex(who.colour)} paint={who.paint} size={16} />
      <span className="sr-only">{who.name}: </span>
      {streak.wins}
    </span>
  );
}

function Totals({ players }: { players: readonly Tally[] }) {
  const rows: [string, (p: Tally) => string][] = [
    [t('leaderboard.average'), (p) => String(p.averagePoints)],
    [t('leaderboard.best'), (p) => String(p.bestPoints)],
    [t('leaderboard.road'), (p) => String(p.longestRoad)],
    [t('leaderboard.stolen'), (p) => String(p.stolen)],
    [t('leaderboard.sevens'), (p) => String(p.sevens)],
    [t('leaderboard.luck'), (p) => signed(p.luck)],
  ];
  return (
    <div className="card-row px-3 py-1">
      <table className="tally-table">
        <thead>
          <tr>
            <th scope="col">
              <span className="sr-only">{t('leaderboard.totals')}</span>
            </th>
            {players.map((p) => (
              <th key={p.id} scope="col">
                <SeatBadge seat={colourIndex(p.colour)} paint={p.paint} size={20} />
                <span className="sr-only">{p.name}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, value]) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              {players.map((p) => (
                <td key={p.id}>{value(p)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function GameRow({ game, players }: { game: GameRecord; players: readonly Tally[] }) {
  const winner = players.find((p) => p.id === winnerId(game));
  const points = players.map((p) => game.players.find((x) => x.playerId === p.id)?.points ?? 0);
  return (
    <li className="card-row tally-game">
      <span className="flex min-w-0 grow flex-col">
        <span className="flex min-w-0 items-center gap-1 font-extrabold">
          {winner === undefined ? null : (
            <SeatBadge seat={colourIndex(winner.colour)} paint={winner.paint} size={18} />
          )}
          <span className="truncate">{t('leaderboard.won', { name: winner?.name ?? '' })}</span>
        </span>
        <span className="text-xs text-ink-700">
          {t('leaderboard.when', {
            date: dateText(game.finishedAt),
            time: durationText(game.durationMs),
          })}
        </span>
      </span>
      <span className="tally-number">
        <span className="sr-only">{t('leaderboard.points')} </span>
        {points.join(' : ')}
      </span>
    </li>
  );
}
