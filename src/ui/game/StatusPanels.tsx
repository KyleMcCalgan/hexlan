import type { ReactNode } from 'react';
import type { GameView, SeatId } from '@/engine';
import { t } from '@/i18n';
import { Button } from '../components/Button';
import { seatName } from './format';
import { SeatLabel } from './SeatLabel';

interface PausePanelProps {
  view: GameView;
  paused: readonly SeatId[];
  /** Set on the host: starts a rejoin pairing for a missing seat. */
  onReconnect: ((seat: SeatId) => void) | null;
  /** Why the last code could not be made. */
  error: string | null;
  /** What helps instead of `onReconnect` when the missing players come back by themselves. */
  help: string | null;
  /** The host's room for online play. */
  room: ReactNode;
  onMenu: () => void;
}

/** Somebody is gone: the host can bring them back, the others can only wait. */
export function PausePanel({
  view,
  paused,
  error,
  onReconnect,
  help,
  room,
  onMenu,
}: PausePanelProps) {
  const mine = view.forSeat !== 'public' && paused.includes(view.forSeat);
  return (
    <div data-testid="pause" className="flex flex-col items-center gap-3 text-center">
      <p role="status" className="text-lg font-bold">
        <span className="sr-only">
          {t('pause.waiting', { names: paused.map((s) => seatName(view, s)).join(', ') })}
        </span>
        <span aria-hidden="true" className="flex flex-wrap items-center justify-center gap-x-2">
          {t('pause.waitingFor')}
          {paused.map((s) => (
            <SeatLabel key={s} view={view} seat={s} size={26} />
          ))}
        </span>
      </p>
      <span className="spinner" aria-hidden="true" />
      {mine ? <p>{t('pause.me')}</p> : null}
      {error === null ? null : (
        <p role="alert" className="font-bold text-bad">
          {error}
        </p>
      )}
      <p className="text-sm">
        {help ?? t(onReconnect === null ? 'pause.clientHelp' : 'pause.hostHelp')}
      </p>
      {room}
      <div className="flex flex-wrap justify-center gap-2">
        {onReconnect === null
          ? null
          : paused.map((s) => (
              <Button
                key={s}
                variant="primary"
                onClick={() => {
                  onReconnect(s);
                }}
              >
                {t('pause.reconnect', { name: seatName(view, s) })}
              </Button>
            ))}
        <Button onClick={onMenu}>{t('menu.title')}</Button>
      </div>
    </div>
  );
}

/** This phone has lost the game: why, the way back in if there is one, and the way out. */
export function ClosedPanel({
  message,
  saved,
  onRejoin,
  onHome,
}: {
  message: string;
  /** The host closed the game and can go on with it later. */
  saved: boolean;
  onRejoin: (() => void) | null;
  onHome: () => void;
}) {
  return (
    <div data-testid="closed" className="flex flex-col items-center gap-3 text-center">
      <p role="alert" className="text-lg font-bold">
        {message}
      </p>
      {onRejoin === null ? null : (
        <p className="text-sm">{t(saved ? 'resume.saved' : 'closed.rejoinHelp')}</p>
      )}
      <div className="flex flex-wrap justify-center gap-2">
        {onRejoin === null ? null : (
          <Button variant="primary" large onClick={onRejoin}>
            {t('rejoin.button')}
          </Button>
        )}
        <Button large onClick={onHome}>
          {t('end.home')}
        </Button>
      </div>
    </div>
  );
}
