import type { GameView, SeatId } from '@/engine';
import { t } from '@/i18n';
import { Button } from '../components/Button';
import { Panel } from '../components/Panel';
import { seatName } from './format';

interface PausePanelProps {
  view: GameView;
  paused: readonly SeatId[];
  /** Set on the host: starts a rejoin pairing for a missing seat. */
  onReconnect: ((seat: SeatId) => void) | null;
}

export function PausePanel({ view, paused, onReconnect }: PausePanelProps) {
  if (paused.length === 0) return null;
  const mine = view.forSeat !== 'public' && paused.includes(view.forSeat);
  return (
    <Panel title={t('pause.title')}>
      <div data-testid="pause" className="flex flex-col gap-2">
        <p role="status">
          {t('pause.waiting', { names: paused.map((s) => seatName(view, s)).join(', ') })}
        </p>
        {mine ? <p>{t('pause.me')}</p> : null}
        {onReconnect === null ? (
          <p>{t('pause.clientHelp')}</p>
        ) : (
          <>
            <p>{t('pause.hostHelp')}</p>
            {paused.map((s) => (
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
          </>
        )}
      </div>
    </Panel>
  );
}

export function EndPanel({ view, onHome }: { view: GameView; onHome: () => void }) {
  if (view.winner === null) return null;
  const points = (s: SeatId) =>
    (view.seats[s]?.publicVp ?? 0) + (view.revealed?.[s]?.hiddenVpCards ?? 0);
  return (
    <Panel title={t('end.title')}>
      <div data-testid="end" className="flex flex-col gap-2">
        <p className="text-xl font-bold">
          {t('end.winner', { name: seatName(view, view.winner), points: points(view.winner) })}
        </p>
        <h3 className="font-bold">{t('end.scores')}</h3>
        <ul>
          {view.seatOrder.map((s) => (
            <li key={s}>
              {t('end.score', {
                name: seatName(view, s),
                points: points(s),
                hidden: view.revealed?.[s]?.hiddenVpCards ?? 0,
              })}
            </li>
          ))}
        </ul>
        <Button variant="primary" large onClick={onHome}>
          {t('end.home')}
        </Button>
      </div>
    </Panel>
  );
}
