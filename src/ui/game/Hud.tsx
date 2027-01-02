import { useContext, useState } from 'react';
import type { GameHints, GameView, Resource, SeatId } from '@/engine';
import { t } from '@/i18n';
import { Art, Die, type ArtName } from '../art';
import { SeatBadge } from '../board/SeatMarker';
import { ComputerContext, ComputerSign } from '../opponent/ComputerSign';
import { RESOURCE_LIST, colourIndex } from './format';
import { ribbonText, rolledText, rollingText } from './turn-text';
import { useDelta } from './use-delta';

// The fixed parts of the game screen held sideways; some serve the upright one too (src/ui/upright). `data-board-avoid` marks what the 3D board must stay clear of.

/** Whose move it is and the last roll, just above the buttons: beside the board, not over it (D-070). */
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
  // With the published rules for two a turn has two rolls: the first stays in sight until the second.
  const first = waiting && !rolling ? view.turn.firstRoll : undefined;
  return (
    <div className="turn-ribbon" data-board-avoid="" data-testid="turn-ribbon">
      {phase === 'SETUP' ? null : (
        <div
          key={roll === null ? 'open' : 'rolled'}
          className={`flex shrink-0 items-center gap-1 ${justRolled ? 'pop' : ''}`}
        >
          {first === undefined ? null : (
            <span className="count" data-testid="first-roll">
              {first[0] + first[1]}
            </span>
          )}
          <Die value={roll?.[0] ?? null} size={34} turn={-6} />
          <Die value={roll?.[1] ?? null} size={34} turn={6} />
          {roll === null ? null : (
            <span className="count ml-0.5" aria-hidden="true">
              {roll[0] + roll[1]}
            </span>
          )}
        </div>
      )}
      <div className="flex min-w-0 items-center gap-1.5">
        <p role="status" data-testid="prompt" className="ribbon text-sm wrap-anywhere">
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

type Seat = NonNullable<GameView['seats'][SeatId]>;

/**
 * Cards, development cards, knights and road of one player. Gold marks who holds the award for it. The player's own
 * (`own`) leave out the development cards, which stand in their stack, and turn red above the limit of a 7.
 */
export function QuickStats({
  view,
  id,
  seat,
  coming,
  size = 16,
  own = false,
}: {
  view: GameView;
  id: SeatId;
  seat: Seat;
  /** Cards still on their way: in the hand already, but not shown yet. */
  coming: number;
  /** Of the pictures, in pixels. */
  size?: number;
  own?: boolean;
}) {
  const cards = Math.max(0, seat.handCount - coming);
  const { longestRoad, largestArmy } = view.awards;
  const stats: [ArtName, string, number, boolean][] = [
    ['hand', t('players.cards', { n: cards }), cards, false],
    ['cards', t('players.dev', { n: seat.devCardCount }), seat.devCardCount, false],
    [
      'knight',
      t('players.knights', { n: seat.playedKnights }),
      seat.playedKnights,
      largestArmy.holder === id,
    ],
    [
      'road',
      t('players.road', { n: seat.longestRoadLength }),
      seat.longestRoadLength,
      longestRoad.holder === id,
    ],
  ];
  const limit = view.config.discardLimit;
  const over = own && cards > limit && view.turn.phase !== 'GAME_OVER';
  return (
    <ul
      className={`quick-stats ${own ? 'quick-own' : ''}`}
      data-board-avoid={own ? '' : undefined}
      data-testid={own ? 'my-stats' : `stats-${id}`}
    >
      {(own ? stats.filter(([art]) => art !== 'cards') : stats).map(([art, text, n, award]) => (
        <li
          key={art}
          className={award ? 'quick-award' : over && art === 'hand' ? 'quick-over' : ''}
        >
          <Art name={art} size={size} />
          <span className="sr-only">{text}</span>
          <span aria-hidden="true">{n}</span>
        </li>
      ))}
      {own || seat.tokens === undefined ? null : (
        <li>
          <i className="token-dot" />
          <span className="sr-only">{t('players.tokens', { n: seat.tokens })}</span>
          <span aria-hidden="true">{seat.tokens}</span>
        </li>
      )}
    </ul>
  );
}

/** One pill per opponent: shape, name and public points. Their other numbers fold out underneath. */
export function OpponentPills({
  view,
  offline,
  gains,
  coming,
  onOpen,
}: {
  view: GameView;
  offline: readonly SeatId[];
  /** Cards that have just arrived at each player. */
  gains: Partial<Record<SeatId, number>>;
  /** Cards that are still in the air. */
  coming: Partial<Record<SeatId, number>>;
  onOpen: (seat: SeatId) => void;
}) {
  // A phone held sideways has little room to spare, so there the numbers start folded away. The width counts too,
  // because phones are still held upright when the game starts.
  const [open, setOpen] = useState(
    () => window.matchMedia('(min-width: 1000px) and (min-height: 481px)').matches,
  );
  const active = view.turn.phase === 'GAME_OVER' ? null : view.turn.activeSeat;
  const computer = useContext(ComputerContext);
  return (
    <div
      className={`flex flex-col items-end ${open ? 'gap-1' : 'gap-2'}`}
      data-board-avoid=""
      data-testid="opponents"
    >
      <ul id="opponents" className={`flex flex-col ${open ? 'gap-1.5' : 'gap-2'}`}>
        {view.seatOrder
          .filter((id) => id !== view.forSeat)
          .map((id) => {
            const seat = view.seats[id];
            if (seat === undefined) return null;
            const away = offline.includes(id);
            return (
              <li key={id} className="relative">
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
                  data-seat-pill={id}
                  className={`pill relative z-1 h-10 ${computer?.seat === id ? 'w-48' : 'w-36'} gap-1 pr-2 pl-1 text-sm after:absolute after:-inset-1.5 ${active === id ? 'pill-active' : ''} ${away ? 'pill-empty' : ''}`}
                  onClick={() => {
                    onOpen(id);
                  }}
                >
                  <SeatBadge seat={colourIndex(seat.colour)} size={28} onDark />
                  <ComputerSign seat={id} size={24} />
                  <span className="min-w-0 grow truncate text-left">{seat.name}</span>
                  {away ? <span className="sr-only">{t('players.offline')}</span> : null}
                  <Art name="star" size={16} />
                  <span className="sr-only">{t('hud.points')}</span>
                  <span className="text-base tabular-nums">{seat.publicVp}</span>
                  <Art name="chevron" size={11} />
                </button>
                {open ? (
                  <QuickStats view={view} id={id} seat={seat} coming={coming[id] ?? 0} />
                ) : null}
              </li>
            );
          })}
      </ul>
      <button
        type="button"
        className="pill quick-toggle relative h-7 gap-1.5 px-3 text-xs after:absolute after:-inset-2.5"
        aria-expanded={open}
        aria-controls="opponents"
        onClick={() => {
          setOpen(!open);
        }}
      >
        {t('hud.stats')}
        <Art name="chevron" size={11} className={open ? '-rotate-90' : 'rotate-90'} />
      </button>
    </div>
  );
}

function ResourceToken({
  resource,
  n,
  reason,
  onTrade,
}: {
  resource: Resource;
  n: number;
  reason: string | undefined;
  onTrade: () => void;
}) {
  const { delta, change } = useDelta(n);
  return (
    <li className="relative" data-testid={`hand-${resource}`}>
      {/* The button is as high as fits, up to 48 px; the pill inside it is a little smaller. */}
      <button
        type="button"
        className="hand-token"
        aria-label={t('hud.tradeToken', { resource: t(`resource.${resource}`), n })}
        aria-disabled={reason !== undefined || undefined}
        onClick={onTrade}
      >
        <span
          data-hand={resource}
          className={`pill h-[clamp(32px,9.8dvh,42px)] w-full justify-between pr-1 pl-1.5 ${n === 0 && delta === 0 ? 'pill-empty' : ''} ${delta > 0 ? 'pill-active' : ''}`}
        >
          <Art name={resource satisfies ArtName} size={30} />
          <span className="count">{n}</span>
        </span>
      </button>
      {delta === 0 ? null : (
        <span
          key={change}
          className={`delta pointer-events-none absolute top-1/2 left-full -mt-3 -ml-1 ${delta < 0 ? 'delta-loss' : ''}`}
          aria-hidden="true"
        >
          {delta > 0 ? `+${delta}` : `−${-delta}`}
        </span>
      )}
    </li>
  );
}

/**
 * What the player holds of each resource; a tap starts a trade with it. Cards that are still on their way are not
 * counted yet. A red line around them warns that a 7 would cost half of them.
 */
export function ResourceTokens({
  view,
  coming,
  tradeReason,
  onTrade,
  onUnavailable,
}: {
  view: GameView;
  coming: Partial<Record<Resource, number>>;
  /** Why no trade can be started now. */
  tradeReason: string | undefined;
  onTrade: (resource: Resource) => void;
  onUnavailable: (reason: string) => void;
}) {
  const hand = view.me?.hand;
  if (hand === undefined) return null;
  const shown = (r: Resource) => Math.max(0, hand[r] - (coming[r] ?? 0));
  const total = RESOURCE_LIST.reduce((sum, r) => sum + shown(r), 0);
  const limit = view.config.discardLimit;
  const over = total > limit && view.turn.phase !== 'GAME_OVER';
  return (
    <div className="hand" data-over={over} data-testid="hand" data-board-avoid="">
      <ul className="flex flex-col">
        {RESOURCE_LIST.map((r) => (
          <ResourceToken
            key={r}
            resource={r}
            n={shown(r)}
            reason={tradeReason}
            onTrade={() => {
              if (tradeReason === undefined) onTrade(r);
              else onUnavailable(tradeReason);
            }}
          />
        ))}
      </ul>
      <p role="status" className="sr-only">
        {over ? t('hud.overLimit', { n: total, limit }) : ''}
      </p>
    </div>
  );
}

/** The stack of development cards in hand. It glows when one can be played. */
export function CardStack({
  view,
  coming,
  glow,
  onOpen,
}: {
  view: GameView;
  /** Cards still on their way to the stack. */
  coming: number;
  glow: boolean;
  onOpen: () => void;
}) {
  const count = (view.me?.devCards.filter((c) => !c.played).length ?? 0) - coming;
  return (
    <button
      type="button"
      className="flex h-12 w-(--rail) items-center"
      aria-label={t('hud.cards', { n: count })}
      data-board-avoid=""
      onClick={onOpen}
    >
      <span data-card-stack="" className={`rounded-xl ${glow ? 'pill-active' : ''}`}>
        <Art name="cards" size={48} />
      </span>
      <span className="count -ml-1" aria-hidden="true">
        {count}
      </span>
    </button>
  );
}
