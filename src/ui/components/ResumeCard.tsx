import { useState, type ReactNode } from 'react';
import { t } from '@/i18n';
import type { SavedGameInfo } from '@/session';
import { useResumeStore, useScreenStore, useSessionStore } from '@/stores';
import { SeatBadge } from '../board/SeatMarker';
import { colourIndex } from '../game/format';
import { Portrait } from '../opponent/Portrait';
import { agoText } from '../when';
import { Button } from './Button';
import { Fold } from './Options';

/** True while this device has a game to go on with; the buttons for a new game are the second choice then. */
export function useHasUnfinished(): boolean {
  const mine = useResumeStore((s) => s.unfinished.some((g) => g.problem === null));
  const seat = useSessionStore((s) => s.rejoin !== null);
  return mine || seat;
}

/** The games that were left before anybody had won: hosted here, or a seat in somebody else's (D-082). */
export function ResumeCard() {
  const navigate = useScreenStore((s) => s.navigate);
  const unfinished = useResumeStore((s) => s.unfinished);
  const resume = useResumeStore((s) => s.resume);
  const throwAway = useResumeStore((s) => s.throwAway);
  const throwAwaySeat = useResumeStore((s) => s.throwAwaySeat);
  const rejoin = useSessionStore((s) => s.rejoin);
  const setRejoining = useSessionStore((s) => s.setRejoining);
  const [error, setError] = useState<string | null>(null);
  const [undo, setUndo] = useState<(() => Promise<void>) | null>(null);
  const [now] = useState(() => Date.now());

  const goOn = async (gameId: string) => {
    const r = await resume(gameId);
    if (r.ok) navigate('game');
    else setError(t(`resume.${r.reason}`));
  };
  /** No question first: it can be taken back. */
  const drop = async (forget: () => Promise<() => Promise<void>>) => {
    const back = await forget();
    setError(null);
    setUndo(() => back);
  };

  const rows = unfinished.map((game) => ({
    key: game.gameId,
    at: game.savedAt,
    row: (first: boolean) => (
      <Unfinished
        about={gameAbout(game, agoText(game.savedAt, now))}
        onDrop={() => drop(() => throwAway(game.gameId))}
        action={
          game.problem === null ? (
            <Button
              variant={first ? 'primary' : 'secondary'}
              onClick={() => void goOn(game.gameId)}
            >
              {t('resume.button')}
            </Button>
          ) : (
            <p className="font-bold">{t(`resume.${game.problem}`)}</p>
          )
        }
      >
        <Players game={game} />
      </Unfinished>
    ),
  }));
  if (rejoin !== null)
    rows.push({
      key: rejoin.sessionId,
      at: rejoin.savedAt,
      row: (first) => (
        <Unfinished
          about={t('resume.when', { when: agoText(rejoin.savedAt, now) })}
          onDrop={() => drop(throwAwaySeat)}
          action={
            <Button
              variant={first ? 'primary' : 'secondary'}
              onClick={() => {
                setRejoining(true);
                navigate('join');
              }}
            >
              {t('rejoin.button')}
            </Button>
          }
        >
          <p className="home-seat">
            {rejoin.hostName === ''
              ? t('resume.seat')
              : t('resume.seatWith', { name: rejoin.hostName })}
          </p>
        </Unfinished>
      ),
    });
  rows.sort((a, b) => b.at - a.at);
  const [newest, ...older] = rows;
  if (newest === undefined && undo === null) return null;

  return (
    <section className="home-now" aria-labelledby="resume-title">
      <h2 id="resume-title" className="ribbon">
        {t('resume.title')}
      </h2>
      {undo === null ? null : (
        <div role="status" className="menu-notice flex items-center justify-between gap-2">
          {t('resume.thrown')}
          <Button
            onClick={() => {
              setUndo(null);
              void undo();
            }}
          >
            {t('resume.undo')}
          </Button>
        </div>
      )}
      {error === null ? null : (
        <p role="alert" className="menu-notice">
          {error}
        </p>
      )}
      {newest === undefined ? null : <div key={newest.key}>{newest.row(true)}</div>}
      {older.length === 0 ? null : (
        <Fold title={t('resume.older', { n: older.length })}>
          {older.map(({ key, row }) => (
            <div key={key}>{row(false)}</div>
          ))}
        </Fold>
      )}
    </section>
  );
}

function gameAbout(game: SavedGameInfo, when: string): string {
  if (game.problem !== null) return t('resume.when', { when });
  return game.turn === 0
    ? t('resume.opening', { when })
    : t('resume.turn', { turn: game.turn, when });
}

function Unfinished({
  children,
  about,
  action,
  onDrop,
}: {
  children: ReactNode;
  about: string;
  action: ReactNode;
  onDrop: () => Promise<void>;
}) {
  return (
    <section className="flex flex-col" data-testid="unfinished">
      <div className="home-game">
        {children}
        {action}
      </div>
      <div className="home-when">
        <span>{about}</span>
        <Button variant="quiet" className="home-drop" onClick={() => void onDrop()}>
          {t('resume.throwAway')}
        </Button>
      </div>
    </section>
  );
}

function Players({ game }: { game: SavedGameInfo }) {
  if (game.players.length === 0) return null;
  return (
    <ul className="home-players">
      {game.players.map((p) => (
        <li key={p.colour}>
          {p.computer === undefined ? (
            <SeatBadge seat={colourIndex(p.colour)} paint={p.paint} size={22} />
          ) : (
            <>
              <Portrait level={p.computer} size={22} />
              <span className="sr-only">{t('computer.sign')}</span>
            </>
          )}
          <span className="truncate">{p.name}</span>
          <span className="font-display" aria-hidden="true">
            {p.points}
          </span>
          <span className="sr-only">{t('resume.points', { n: p.points })}</span>
        </li>
      ))}
    </ul>
  );
}
