import type { ReactNode } from 'react';
import type { GameStats, GameView, SeatId, SeatStats } from '@/engine';
import { SeatBadge } from '../board/SeatMarker';
import { ComputerSign } from '../opponent/ComputerSign';
import { colourIndex, seatName } from './format';
import { bankPrice, tradePairs } from './moments';
import { SeatLabel } from './SeatLabel';
import { Fact, SeatRows } from './SummaryRows';
import { st } from './summary-text';

interface Spot {
  x: number;
  y: number;
  /** The name stands on the side where no line leaves. */
  name: 'above' | 'below';
}

/** Where the players stand, in percent: opposite each other, in a triangle or in the corners. */
const SPOTS: Record<number, readonly Spot[]> = {
  2: [
    { x: 20, y: 50, name: 'below' },
    { x: 80, y: 50, name: 'below' },
  ],
  3: [
    { x: 50, y: 10, name: 'above' },
    { x: 80, y: 90, name: 'below' },
    { x: 20, y: 90, name: 'below' },
  ],
  4: [
    { x: 20, y: 10, name: 'above' },
    { x: 80, y: 10, name: 'above' },
    { x: 80, y: 90, name: 'below' },
    { x: 20, y: 90, name: 'below' },
  ],
};

/** The trade routes: a line between two players, wider the more they traded. */
function Routes({ view, stats }: { view: GameView; stats: GameStats }) {
  const seats = view.seatOrder;
  const spots = SPOTS[seats.length] ?? [];
  const pairs = tradePairs(stats, seats);
  const top = Math.max(1, ...pairs.map((p) => p.n));
  const lines = pairs.flatMap((p) => {
    const [a, b] = [spots[seats.indexOf(p.a)], spots[seats.indexOf(p.b)]];
    if (a === undefined || b === undefined) return [];
    // The two diagonals cross in the middle, so their numbers stand nearer to one end.
    const at = a.x !== b.x && a.y !== b.y && seats.length === 4 ? (a.y < b.y ? 0.3 : 0.7) : 0.5;
    return [{ ...p, a, b, id: p.a + p.b, x: a.x + (b.x - a.x) * at, y: a.y + (b.y - a.y) * at }];
  });
  return (
    <section
      className="recap-picture trade-routes"
      data-players={seats.length}
      data-testid="routes"
    >
      <h3>{st('routes')}</h3>
      <ul className="sr-only">
        {pairs.map(({ a, b, n }) => (
          <li key={a + b}>{st('pair', { a: seatName(view, a), b: seatName(view, b), n })}</li>
        ))}
      </ul>
      <div className="route-plot" aria-hidden="true">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none">
          {[...lines]
            .sort((p, q) => p.n - q.n)
            .map(({ id, n, a, b }) => {
              const d = `M${String(a.x)} ${String(a.y)}L${String(b.x)} ${String(b.y)}`;
              if (n === 0) return <path key={id} d={d} className="route-none" />;
              const width = 4 + (8 * n) / top;
              return (
                <g key={id}>
                  <path d={d} className="route-casing" strokeWidth={width + 3} />
                  <path d={d} className="route-line" strokeWidth={width} />
                </g>
              );
            })}
        </svg>
        {lines
          .filter((l) => l.n > 0)
          .map((l) => (
            <b key={l.id} className="count" style={{ left: `${l.x}%`, top: `${l.y}%` }}>
              {l.n}
            </b>
          ))}
        {seats.map((seat, i) => {
          const spot = spots[i];
          if (spot === undefined) return null;
          return (
            <span
              key={seat}
              className="route-player"
              data-name={spot.name}
              style={{ left: `${spot.x}%`, top: `${spot.y}%` }}
            >
              <SeatBadge
                seat={colourIndex(view.seats[seat]?.colour ?? 'c1')}
                size={seats.length === 2 ? 44 : 32}
              />
              <ComputerSign seat={seat} size={20} />
              <span className="route-name">{seatName(view, seat)}</span>
            </span>
          );
        })}
      </div>
      {lines.some((l) => l.n > 0) ? null : <p className="route-word">{st('pairNone')}</p>}
    </section>
  );
}

/** A small list beside the picture: a line per player and one word over each number. */
function Ledger({
  view,
  stats,
  title,
  heads,
  testId,
  children,
}: {
  view: GameView;
  stats: GameStats;
  title: string;
  heads: readonly string[];
  testId: string;
  children: (s: SeatStats) => ReactNode;
}) {
  return (
    <section className="recap-picture ledger" data-heads={heads.length} data-testid={testId}>
      <div className="ledger-row">
        <h3>{title}</h3>
        {heads.map((head) => (
          <span key={head} className="recap-word" aria-hidden="true">
            {head}
          </span>
        ))}
      </div>
      <ul>
        {view.seatOrder.map((seat: SeatId) => {
          const s = stats.seats[seat];
          return s === undefined ? null : (
            <li key={seat} className="ledger-row">
              <SeatLabel view={view} seat={seat} size={18} />
              {children(s)}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** A number under its word; a zero stands back. */
function Cell({ label, value }: { label: string; value: number | null }) {
  return (
    <span className="ledger-number" data-faint={value === null || value === 0}>
      <span className="sr-only">{label}</span>
      <b>{value ?? '–'}</b>
    </span>
  );
}

/** Who traded with whom, what the bank took for a card, and the offers. Without trades between players only the bank. */
export function TradingPage({ view, stats }: { view: GameView; stats: GameStats }) {
  if (view.config.tradeMode === 'bankOnly') return <BankOnly view={view} stats={stats} />;
  return (
    <div className="trading" data-testid="trading">
      <Routes view={view} stats={stats} />
      <Ledger
        view={view}
        stats={stats}
        title={st('bank')}
        heads={[st('bankTrades'), st('bankPrice')]}
        testId="bank-trades"
      >
        {(s) => (
          <>
            <Cell label={st('bankTrades')} value={s.bank.trades} />
            <Cell label={st('bankPrice')} value={bankPrice(s)} />
          </>
        )}
      </Ledger>
      <Ledger
        view={view}
        stats={stats}
        title={st('offers')}
        heads={[st('offersMade'), st('offersYes'), st('offersNo')]}
        testId="offers"
      >
        {(s) => (
          <>
            <Cell label={st('offersMade')} value={s.offers.made} />
            <Cell label={st('offersYesLong')} value={s.offers.accepted} />
            <Cell label={st('offersNoLong')} value={s.offers.declined} />
          </>
        )}
      </Ledger>
    </div>
  );
}

function BankOnly({ view, stats }: { view: GameView; stats: GameStats }) {
  return (
    <SeatRows view={view} seats={view.seatOrder} even testId="trading">
      {(seat) => {
        const s = stats.seats[seat];
        if (s === undefined) return null;
        const { trades, given } = s.bank;
        const price = bankPrice(s);
        return (
          <>
            <Fact art="harbour" value={trades} label={st('bankTrades')} faint={trades === 0} />
            <Fact art="hand" value={given} label={st('given')} faint={given === 0} />
            <Fact
              art="trade"
              value={price ?? '–'}
              label={price === null ? st('bankNone') : st('bankPrice')}
              faint={price === null}
            />
          </>
        );
      }}
    </SeatRows>
  );
}
