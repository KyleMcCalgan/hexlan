import { useEffect, useMemo, useRef, useState } from 'react';
import { t } from '@/i18n';
import { createGame, dailyOf, fastWin, type Daily } from '@/session';
import {
  useDailyStore,
  useProfileStore,
  useResumeStore,
  useScreenStore,
  useSessionStore,
} from '@/stores';
import { Art } from '../art';
import { Button } from '../components/Button';
import { Waiting } from '../components/MenuPage';
import { Portrait } from '../opponent/Portrait';
import { ReplayPicture } from '../replays/ReplayPicture';
import { ShareDay, Streaks } from './parts';
import { shareText, triesLine, useDailyCount, useToday, wonLine } from './today';

function Island({ daily }: { daily: Daily }) {
  const game = useMemo(() => {
    const { board } = createGame(daily.config, daily.seed, [
      { id: 's0', name: 'A', colour: 'c1' },
      { id: 's1', name: 'B', colour: 'c2' },
    ]);
    return {
      players: [],
      picture: {
        hexes: Object.entries(board.hexes).map(([hex, h]): [string, string] => [hex, h.terrain]),
        harbours: board.harbours.map((h) => h.edge),
        roads: [],
        buildings: [],
      },
    };
  }, [daily]);
  return <ReplayPicture game={game} />;
}

/** The second step of the Play window for the daily island (D-127): what today brings, how it stands, and Play. */
export function DailyStep({ name }: { name: string }) {
  const navigate = useScreenStore((s) => s.navigate);
  const playComputer = useSessionStore((s) => s.playComputer);
  const resume = useResumeStore((s) => s.resume);
  const throwAway = useResumeStore((s) => s.throwAway);
  const known = useProfileStore((s) => s.playerId !== null);
  const date = useToday();
  const daily = useMemo(() => dailyOf(date), [date]);
  const count = useDailyCount(date);
  const { tries, wonOn, best } = count.today;
  const games = useDailyStore((s) => s.days[date]);
  /** The last try, when it was left before the end. */
  const open = useResumeStore((s) =>
    s.unfinished.find((g) => g.problem === null && g.gameId === games?.at(-1)),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const shown = useRef(true);
  useEffect(() => {
    shown.current = true;
    return () => {
      shown.current = false;
    };
  }, []);

  const begin = async (start: () => Promise<string | null>) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    const problem = await start();
    if (!shown.current) return;
    if (problem === null) {
      navigate('game');
      return;
    }
    setBusy(false);
    setError(problem);
  };
  const play = () =>
    begin(async () => {
      // Few unfinished games are kept: a try that is begun anew must not push out another game.
      const undo = open === undefined ? null : await throwAway(open.gameId);
      const r = await playComputer(daily.level, name, t(`computer.${daily.level}`), {
        daily,
        wanted: () => shown.current,
      });
      if (r.ok) return null;
      await undo?.();
      const reason = r.error.code === 'REFUSED' ? r.error.reason : r.error.code;
      return reason === 'OPPONENT_UNAVAILABLE'
        ? t('computer.loadFailed')
        : t('home.hostFailed', { reason });
    });
  const goOn = (gameId: string) =>
    begin(async () => {
      const r = await resume(gameId);
      return r.ok ? null : t(`resume.${r.reason}`);
    });

  const text = shareText(date, count);
  const goals = [t('daily.star1'), t('daily.star2'), t('daily.star3', { n: fastWin(daily.twist) })];
  return (
    <div className="daily-step">
      <div className="daily-today">
        <Island daily={daily} />
        <div className="min-w-0">
          <p className="daily-foe">
            <Portrait level={daily.level} size={44} />
            {t(`computer.${daily.level}`)}
          </p>
          <p className="font-bold">
            {t('daily.points', { n: daily.config.victoryTarget })}
            {daily.twist === null ? null : (
              <span className="daily-twist">{t(`daily.${daily.twist}.about`)}</span>
            )}
          </p>
        </div>
      </div>
      <ul className="daily-goals">
        {goals.map((goal, i) => {
          const earned = best !== null && best.stars > i;
          return (
            <li key={goal} data-earned={earned}>
              {goal}
              {earned ? <span className="sr-only">{t('daily.earned')}</span> : null}
              <Art name="star" size={26} />
            </li>
          );
        })}
      </ul>
      <div className="daily-side">
        <Streaks played={count.played} won={count.won} />
        <p className="text-center font-bold" data-testid="daily-tries">
          {wonOn !== null ? wonLine(wonOn) : tries > 0 ? triesLine(tries) : t('daily.same')}
        </p>
      </div>
      {error === null ? null : (
        <p role="alert" className="menu-notice">
          {error}
        </p>
      )}
      {busy ? (
        <Waiting>{t('computer.opening')}</Waiting>
      ) : (
        <div className="daily-actions">
          {open === undefined ? null : (
            <Button variant="primary" large onClick={() => void goOn(open.gameId)}>
              {t('daily.goOn')}
            </Button>
          )}
          <Button
            variant={open === undefined ? 'primary' : 'secondary'}
            large
            disabledReason={known ? undefined : t('computer.notYet')}
            onClick={() => void play()}
          >
            {t(open !== undefined ? 'daily.startAgain' : tries > 0 ? 'daily.again' : 'daily.play')}
          </Button>
          {text === null || open !== undefined ? null : <ShareDay text={text} />}
        </div>
      )}
    </div>
  );
}
