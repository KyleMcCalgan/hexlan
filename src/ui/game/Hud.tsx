import { useEffect, useState } from 'react';
import type { GameHints, GameView, Resource, SeatId } from '@/engine';
import { t } from '@/i18n';
import { Art, Die, type ArtName } from '../art';
import { SeatBadge } from '../board/SeatMarker';
import { RESOURCE_LIST, colourIndex } from './format';
import { ribbonText, rolledText, rollingText } from './turn-text';

// The fixed parts of the landscape game screen. `data-board-avoid` marks what the 3D board must stay clear of.

/** Dice above a ribbon that says whose move it is. */
export function TurnRibbon({
  view,
  hints,
  rolling,
  justRolled,
}: {
  view: GameView;
  hints: GameHints;
  /** The dice are still moving: say nothing about the result. */
  rolling: boolean;
  /** For a moment after the roll the ribbon names the result. */
  justRolled: boolean;
}) {
  const { lastRoll, phase, setupStep } = view.turn;
  const waiting = phase === 'PRE_ROLL' || rolling;
  const roll = waiting ? null : lastRoll;
  return (
    <div className="turn-ribbon" data-board-avoid="" data-testid="turn-ribbon">
      {phase === 'SETUP' ? null : (
        <div
          key={roll === null ? 'open' : 'rolled'}
          className={`flex shrink-0 items-center gap-1 ${justRolled ? 'pop' : ''}`}
        >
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
          {rolling ? rollingText(view) : justRolled ? rolledText(view) : ribbonText(view, hints)}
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

/** One pill per opponent: shape, name and public points. */
export function OpponentPills({
  view,
  offline,
  gains,
  onOpen,
}: {
  view: GameView;
  offline: readonly SeatId[];
  /** Cards that have just arrived at each player. */
  gains: Partial<Record<SeatId, number>>;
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
            <li key={id} className="relative" data-seat-pill={id}>
              {gains[id] === undefined ? null : (
                <span
                  key={gains[id]}
                  className="delta absolute top-2 right-full mr-1"
                  aria-hidden="true"
                >
                  {`+${gains[id]}`}
                </span>
              )}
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

const DELTA_MS = 1800;

/** By how much a number changed lately: changes that follow each other quickly are added up. */
function useDelta(value: number): { delta: number; change: number } {
  const [state, setState] = useState({ value, base: value, change: 0 });
  if (state.value !== value) setState({ ...state, value, change: state.change + 1 });
  useEffect(() => {
    if (state.change === 0) return;
    const timer = window.setTimeout(() => {
      setState((s) => ({ ...s, base: s.value }));
    }, DELTA_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [state.change]);
  return { delta: value - state.base, change: state.change };
}

function ResourceToken({ resource, n }: { resource: Resource; n: number }) {
  const { delta, change } = useDelta(n);
  return (
    <li
      data-testid={`hand-${resource}`}
      data-hand={resource}
      className={`pill relative h-[clamp(32px,9.8dvh,42px)] w-(--rail) justify-between pr-1 pl-1.5 ${n === 0 && delta === 0 ? 'pill-empty' : ''} ${delta > 0 ? 'pill-active' : ''}`}
    >
      <Art name={resource satisfies ArtName} size={30} />
      <span className="sr-only">{t(`resource.${resource}`)}</span>
      <span className="count">{n}</span>
      {delta === 0 ? null : (
        <span
          key={change}
          className={`delta absolute left-full -ml-1 ${delta < 0 ? 'delta-loss' : ''}`}
          aria-hidden="true"
        >
          {delta > 0 ? `+${delta}` : `−${-delta}`}
        </span>
      )}
    </li>
  );
}

/** What the player holds of each resource. Cards that are still on their way are not counted yet. */
export function ResourceTokens({
  view,
  coming,
}: {
  view: GameView;
  coming: Partial<Record<Resource, number>>;
}) {
  const hand = view.me?.hand;
  if (hand === undefined) return null;
  return (
    <ul className="flex flex-col gap-1" data-testid="hand" data-board-avoid="">
      {RESOURCE_LIST.map((r) => (
        <ResourceToken key={r} resource={r} n={Math.max(0, hand[r] - (coming[r] ?? 0))} />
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
