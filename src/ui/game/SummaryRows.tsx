import { useId, type ReactNode } from 'react';
import type { GameView, SeatId } from '@/engine';
import { Art, type ArtName } from '../art';
import { SeatLabel } from './SeatLabel';

/** A picture with its number and one word under it: the piece all pages of the summary are made of. */
export function Fact({
  art,
  value,
  label,
  faint = false,
  tall = false,
}: {
  art: ArtName;
  value: ReactNode;
  label: string;
  /** Nothing happened here, so it stands back. */
  faint?: boolean;
  /** The number takes the place of the word, for pictures everybody knows by the end of a game. */
  tall?: boolean;
}) {
  return (
    <li className="recap-fact" data-faint={faint}>
      <span className="recap-piece" data-tall={tall}>
        <Art name={art} size={28} />
        <b>{value}</b>
      </span>
      <span className={tall ? 'sr-only' : 'recap-word'}>{label}</span>
    </li>
  );
}

/** One wide row per player: who, what they did in pictures, and the number that sums it up. */
export function SeatRows({
  view,
  seats,
  first = null,
  even = false,
  testId,
  children,
  end,
}: {
  view: GameView;
  seats: readonly SeatId[];
  /** The player whose row is golden. */
  first?: SeatId | null;
  /** Every row has the same pictures, so they stand under each other. */
  even?: boolean;
  testId?: string;
  children: (seat: SeatId) => ReactNode;
  end?: (seat: SeatId) => ReactNode;
}) {
  return (
    <ul className="recap-rows" data-testid={testId}>
      {seats.map((seat) => (
        <li key={seat} className="recap-row" data-first={seat === first}>
          <SeatLabel view={view} seat={seat} size={26} />
          <ul className="recap-facts" data-even={even}>
            {children(seat)}
          </ul>
          {end === undefined ? null : <div className="recap-end">{end(seat)}</div>}
        </li>
      ))}
    </ul>
  );
}

/** Tiles beside a picture that choose whose numbers it shows. Each says its own headline already. */
export function WhoTiles<T extends SeatId | 'all'>({
  view,
  label,
  options,
  value,
  onChange,
}: {
  view: GameView;
  label: string;
  options: readonly { who: T; note: string; text?: string }[];
  value: T;
  onChange: (who: T) => void;
}) {
  const name = useId();
  return (
    <fieldset className="recap-who">
      <legend className="sr-only">{label}</legend>
      {options.map(({ who, note, text }) => (
        <label key={who} className="tile">
          <input
            type="radio"
            name={name}
            checked={who === value}
            onChange={() => {
              onChange(who);
            }}
          />
          {who === 'all' ? <b>{text}</b> : <SeatLabel view={view} seat={who} size={18} />}
          <span className="recap-word">{note}</span>
        </label>
      ))}
    </fieldset>
  );
}
