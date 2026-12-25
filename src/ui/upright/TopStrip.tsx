import type { ReactNode } from 'react';
import type { GameView, SeatId } from '@/engine';
import { t } from '@/i18n';
import { Art } from '../art';
import { SeatBadge } from '../board/SeatMarker';
import { QuickStats } from '../game/Hud';
import { colourIndex } from '../game/format';
import { ComputerSign } from '../opponent/ComputerSign';

/** The top of the upright screen: the other players with all their numbers, the menu, own points and the time. */
export function TopStrip({
  view,
  offline,
  gains,
  coming,
  timer,
  route,
  messages,
  onOpen,
  onMenu,
  onPoints,
}: {
  view: GameView;
  offline: readonly SeatId[];
  /** Cards that have just arrived at each player. */
  gains: Partial<Record<SeatId, number>>;
  /** Cards that are still in the air. */
  coming: Partial<Record<SeatId, number>>;
  timer: ReactNode;
  /** How long the route on the board is, in the free middle beside the menu. */
  route: ReactNode;
  /** Passing messages, over the sea under the strip. */
  messages: ReactNode;
  onOpen: (seat: SeatId) => void;
  onMenu: () => void;
  onPoints: () => void;
}) {
  const others = view.seatOrder.filter((id) => id !== view.forSeat);
  const one = others.length === 1;
  const active = view.turn.phase === 'GAME_OVER' ? null : view.turn.activeSeat;
  return (
    <div className="up-top">
      <ul className="up-players" data-n={others.length} data-board-avoid="" data-testid="opponents">
        {others.map((id) => {
          const seat = view.seats[id];
          if (seat === undefined) return null;
          const away = offline.includes(id);
          // A long name in a narrow pill: two smaller lines say more than its first three letters.
          const wraps = seat.name.length > (others.length === 3 ? 5 : 10) && !one;
          const stats = (
            <QuickStats
              view={view}
              id={id}
              seat={seat}
              coming={coming[id] ?? 0}
              size={one ? 20 : 15}
            />
          );
          return (
            <li key={id} className="relative">
              <button
                type="button"
                data-seat-pill={id}
                className={`pill up-player ${active === id ? 'pill-active' : ''} ${away ? 'pill-empty' : ''}`}
                onClick={() => {
                  onOpen(id);
                }}
              >
                <SeatBadge seat={colourIndex(seat.colour)} size={one ? 28 : 22} onDark />
                <ComputerSign seat={id} size={28} />
                <span className={`min-w-0 grow text-left ${wraps ? 'up-long-name' : 'truncate'}`}>
                  {seat.name}
                </span>
                {away ? <span className="sr-only">{t('players.offline')}</span> : null}
                {one ? <span className="up-gap" /> : null}
                <Art name="star" size={one ? 18 : 14} />
                <span className="sr-only">{t('hud.points')}</span>
                <span className="tabular-nums">{seat.publicVp}</span>
              </button>
              {stats}
              {gains[id] === undefined ? null : (
                <span key={gains[id]} className="delta up-gain" aria-hidden="true">
                  {`+${gains[id]}`}
                </span>
              )}
            </li>
          );
        })}
      </ul>
      <div className="up-corners">
        <span className="flex items-center gap-2" data-board-avoid="">
          <button
            type="button"
            className="btn btn-round size-12"
            aria-label={t('menu.title')}
            onClick={onMenu}
          >
            <Art name="menu" size={28} />
          </button>
          <button
            type="button"
            className="pill relative h-10 gap-1 px-2.5 after:absolute after:-inset-1.5"
            data-testid="my-points"
            onClick={onPoints}
          >
            <Art name="star" size={18} />
            <span className="sr-only">{t('hud.myPoints')}</span>
            <span className="tabular-nums">{view.me?.totalVp ?? 0}</span>
          </button>
        </span>
        {route}
        <span data-board-avoid="">{timer}</span>
      </div>
      <div className="up-messages">{messages}</div>
    </div>
  );
}
