import { useState } from 'react';
import type { GameHints, GameView, SeatId } from '@/engine';
import { t } from '@/i18n';
import { Art, Die, type ArtName } from '../art';
import { SeatBadge } from '../board/SeatMarker';
import { RESOURCE_LIST, colourIndex, seatName } from './format';
import { ribbonText } from './turn-text';

// The fixed parts of the landscape game screen. `data-board-avoid` marks what the 3D board must stay clear of.

/** Dice above a ribbon that says whose move it is. */
export function TurnRibbon({ view, hints }: { view: GameView; hints: GameHints }) {
  const { lastRoll, phase, setupStep } = view.turn;
  const waiting = phase === 'PRE_ROLL';
  const roll = waiting ? null : lastRoll;
  return (
    <div className="turn-ribbon" data-board-avoid="" data-testid="turn-ribbon">
      {phase === 'SETUP' ? null : (
        <div className="flex shrink-0 items-center gap-1">
          <Die value={roll?.[0] ?? null} size={34} turn={-6} />
          <Die value={roll?.[1] ?? null} size={34} turn={6} />
          {roll === null ? null : (
            <span className="count ml-0.5" aria-hidden="true">
              {roll[0] + roll[1]}
            </span>
          )}
        </div>
      )}
      <div className="flex max-w-full min-w-0 items-center gap-2">
        <p role="status" data-testid="prompt" className="ribbon relative text-base">
          {ribbonText(view, hints)}
        </p>
        {phase === 'SETUP' && setupStep !== null ? (
          <span className="bubble shrink-0 px-2 py-0.5">
            {t('hud.ofTwo', { n: setupStep.round })}
          </span>
        ) : null}
      </div>
      {roll === null ? null : (
        <span className="sr-only" data-testid="last-roll">
          {t('game.lastRoll', { a: roll[0], b: roll[1], total: roll[0] + roll[1] })}
        </span>
      )}
    </div>
  );
}

/**
 * A roll, large over the board for a moment, so nobody misses it. The dice above the ribbon keep showing it.
 * CSS does the timing. A roll that was already there when the screen opened is not shown again.
 */
export function RollResult({ view }: { view: GameView }) {
  const { lastRoll, turnNumber, activeSeat, phase } = view.turn;
  const roll = phase === 'PRE_ROLL' ? null : lastRoll;
  const id = roll === null ? null : `${turnNumber}:${roll.join('+')}`;
  const [old] = useState(id);
  if (roll === null || id === old) return null;
  const n = roll[0] + roll[1];
  return (
    <div key={id} className="roll-result" aria-hidden="true" data-testid="roll-result">
      <div className="flex gap-2">
        <Die value={roll[0]} size={88} turn={-7} />
        <Die value={roll[1]} size={88} turn={7} />
      </div>
      <p className="ribbon px-6 text-xl">
        {view.forSeat === activeSeat
          ? t('hud.youRolled', { n })
          : t('hud.rolled', { name: seatName(view, activeSeat), n })}
      </p>
    </div>
  );
}

/** One pill per opponent: shape, name and public points. */
export function OpponentPills({
  view,
  offline,
  onOpen,
}: {
  view: GameView;
  offline: readonly SeatId[];
  onOpen: () => void;
}) {
  const active = view.turn.phase === 'GAME_OVER' ? null : view.turn.activeSeat;
  return (
    <ul className="flex flex-col gap-2" data-board-avoid="" data-testid="opponents">
      {view.seatOrder
        .filter((id) => id !== view.forSeat)
        .map((id) => {
          const seat = view.seats[id];
          if (seat === undefined) return null;
          const away = offline.includes(id);
          return (
            <li key={id}>
              {/* The pill is 40 px high; the ring around it makes the touch area 48 px. */}
              <button
                type="button"
                className={`pill relative h-10 w-36 gap-1 pr-2 pl-1 text-sm after:absolute after:-inset-1.5 ${active === id ? 'pill-active' : ''} ${away ? 'pill-empty' : ''}`}
                onClick={onOpen}
              >
                <SeatBadge seat={colourIndex(seat.colour)} size={28} onDark />
                <span className="min-w-0 grow truncate text-left">{seat.name}</span>
                {away ? <span className="sr-only">{t('players.offline')}</span> : null}
                <Art name="star" size={16} />
                <span className="sr-only">{t('hud.points')}</span>
                <span className="text-base tabular-nums">{seat.publicVp}</span>
                <Art name="chevron" size={11} />
              </button>
            </li>
          );
        })}
    </ul>
  );
}

/** What the player holds of each resource. */
export function ResourceTokens({ view }: { view: GameView }) {
  const hand = view.me?.hand;
  if (hand === undefined) return null;
  return (
    <ul className="flex flex-col gap-1" data-testid="hand" data-board-avoid="">
      {RESOURCE_LIST.map((r) => (
        <li
          key={r}
          data-testid={`hand-${r}`}
          className={`pill h-[clamp(32px,9.8dvh,42px)] w-(--rail) justify-between pr-1 pl-1.5 ${hand[r] === 0 ? 'pill-empty' : ''}`}
        >
          <Art name={r satisfies ArtName} size={30} />
          <span className="sr-only">{t(`resource.${r}`)}</span>
          <span className="count">{hand[r]}</span>
        </li>
      ))}
    </ul>
  );
}

/** The stack of development cards in hand. It glows when one can be played. */
export function CardStack({
  view,
  hints,
  onOpen,
}: {
  view: GameView;
  hints: GameHints;
  onOpen: () => void;
}) {
  const count = view.me?.devCards.filter((c) => !c.played).length ?? 0;
  return (
    <button
      type="button"
      className="flex h-12 w-(--rail) items-center"
      aria-label={t('hud.cards', { n: count })}
      data-board-avoid=""
      onClick={onOpen}
    >
      <span className={`rounded-xl ${hints.playableCards.length > 0 ? 'pill-active' : ''}`}>
        <Art name="cards" size={48} />
      </span>
      <span className="count -ml-1" aria-hidden="true">
        {count}
      </span>
    </button>
  );
}
