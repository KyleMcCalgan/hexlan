import type { GameView, ReplayTable, Resource, SeatId } from '@/engine';
import { t } from '@/i18n';
import { Art } from '../art';
import { SeatBadge } from '../board/SeatMarker';
import { RESOURCE_LIST, colourIndex, seatName } from '../game/format';
import { CARD_ART } from '../game/DevCard';
import { cardsText, heldCards } from './watch-model';

/** The five kinds of resource a player holds, and what the step shown has changed. */
export function WatchHand({
  hand,
  changes,
}: {
  hand: Record<Resource, number>;
  changes: Partial<Record<Resource, number>>;
}) {
  return (
    <span className="watch-hand">
      {RESOURCE_LIST.map((r) => {
        const by = changes[r];
        return (
          <span
            key={r}
            className="watch-res"
            data-res={r}
            data-changed={by !== undefined || undefined}
          >
            <Art name={r} size={16} />
            <span className="sr-only">{t(`resource.${r}`)}</span>
            <span className="watch-count">
              {hand[r]}
              {by === undefined ? null : <sup>{by > 0 ? `+${by}` : `−${-by}`}</sup>}
            </span>
          </span>
        );
      })}
    </span>
  );
}

/** One player at one moment of the game, with every card open. A tap opens their page. */
export function WatchSeat({
  view,
  table,
  id,
  changes,
  onOpen,
}: {
  view: GameView;
  table: ReplayTable;
  id: SeatId;
  changes: Partial<Record<Resource, number>>;
  onOpen: () => void;
}) {
  const seat = view.seats[id];
  const open = table.open[id];
  if (seat === undefined || open === undefined) return null;
  const { longestRoad, largestArmy } = view.awards;
  const held = heldCards(open.cards);
  return (
    <button
      type="button"
      className="watch-seat"
      data-active={view.turn.phase !== 'GAME_OVER' && view.turn.activeSeat === id}
      data-testid={`watch-seat-${id}`}
      data-board-avoid=""
      onClick={onOpen}
    >
      <span className="sr-only">{t('replay.player', { name: seatName(view, id) })}.</span>
      <span className="watch-head">
        <SeatBadge seat={colourIndex(seat.colour)} size={18} onDark />
        <span className="watch-name">{seat.name}</span>
        {longestRoad.holder === id ? (
          <span className="watch-award">
            <Art name="road" size={14} />
            <span className="sr-only">{t('players.longestRoad')}</span>
          </span>
        ) : null}
        {largestArmy.holder === id ? (
          <span className="watch-award">
            <Art name="knight" size={14} />
            <span className="sr-only">{t('players.largestArmy')}</span>
          </span>
        ) : null}
        <Art name="star" size={15} />
        <span className="sr-only">{t('hud.points')}</span>
        <span className="watch-points">{open.points}</span>
      </span>
      <WatchHand hand={open.hand} changes={changes} />
      <span className="watch-cards">
        <span className={held.length === 0 ? undefined : 'sr-only'}>{cardsText(open.cards)}</span>
        {held.map(([type, n]) => (
          <span key={type} className="watch-card" aria-hidden="true">
            <Art name={CARD_ART[type]} size={15} />
            {n}
          </span>
        ))}
      </span>
    </button>
  );
}
