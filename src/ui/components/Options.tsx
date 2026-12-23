import { useId, type ReactNode } from 'react';
import { Art } from '../art';
import { Stepper } from './Stepper';

/** One rule somebody may read but not change. */
function Fixed({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note?: string | undefined;
}) {
  return (
    <div className="card-row px-3 py-2">
      <p className="flex items-center justify-between gap-3">
        <span>{label}</span>
        <strong className="text-right">{value}</strong>
      </p>
      {note === undefined ? null : <p className="text-sm text-ink-700">{note}</p>}
    </div>
  );
}

/** Short options in one bar, beside their name when there is room. Real radio buttons. */
export function Bar({
  label,
  note,
  value,
  options,
  locked = false,
  onChange,
}: {
  label: string;
  note?: string | undefined;
  value: string;
  options: { value: string; text: string }[];
  locked?: boolean;
  onChange: (value: string) => void;
}) {
  const name = useId();
  if (locked)
    return (
      <Fixed
        label={label}
        value={options.find((o) => o.value === value)?.text ?? value}
        note={note}
      />
    );
  return (
    <fieldset className="card-row bar-row" aria-label={label}>
      <span className="min-w-0 grow">
        <span className="block font-extrabold" aria-hidden="true">
          {label}
        </span>
        {note === undefined ? null : <span className="block text-sm text-ink-700">{note}</span>}
      </span>
      <span className="bar">
        {options.map((o) => (
          <label key={o.value}>
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={o.value === value}
              onChange={() => {
                onChange(o.value);
              }}
            />
            <span>{o.text}</span>
          </label>
        ))}
      </span>
    </fieldset>
  );
}

export interface Tile {
  value: string;
  text: string;
  /** A picture in front of the text. */
  icon?: ReactNode;
  disabled?: boolean;
}

/** Large tiles of which one is chosen. Real radio buttons, so keyboards and screen readers know them. */
export function TileChoice({
  label,
  value,
  tiles,
  tileWidth,
  bare = false,
  locked = false,
  onChange,
}: {
  label: string;
  /** The label is only for screen readers. */
  bare?: boolean;
  /** Null when none of the tiles is the current state. */
  value: string | null;
  tiles: Tile[];
  /** Smallest width of a tile in px; it decides how many fit in a row. */
  tileWidth?: 64 | 88 | 120;
  locked?: boolean;
  onChange: (value: string) => void;
}) {
  const name = useId();
  if (locked) {
    const current = tiles.find((tile) => tile.value === value);
    return current === undefined ? null : <Fixed label={label} value={current.text} />;
  }
  const width =
    tileWidth === 120 ? '[--tile:120px]' : tileWidth === 64 ? '[--tile:64px]' : '[--tile:88px]';
  return (
    <fieldset className="min-w-0">
      <legend className={bare ? 'sr-only' : 'group-title'}>{label}</legend>
      <div className={`tiles ${width}`}>
        {tiles.map((tile) => (
          <label key={tile.value} className="tile">
            <input
              type="radio"
              name={name}
              value={tile.value}
              checked={tile.value === value}
              disabled={tile.disabled}
              onChange={() => {
                onChange(tile.value);
              }}
            />
            {tile.icon}
            <span>{tile.text}</span>
            <span className="tile-tick" aria-hidden="true">
              <Art name="check" size={12} />
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** An on/off option. */
export function Toggle({
  label,
  note,
  checked,
  states,
  locked = false,
  onChange,
}: {
  label: string;
  note?: string;
  checked: boolean;
  /** Words for off and on, for the read-only view. */
  states: [string, string];
  locked?: boolean;
  onChange: (checked: boolean) => void;
}) {
  const noteId = useId();
  if (locked) return <Fixed label={label} value={checked ? states[1] : states[0]} />;
  return (
    <div className="card-row switch-row">
      <span>
        <span className="block font-extrabold" aria-hidden="true">
          {label}
        </span>
        {note === undefined ? null : (
          <span id={noteId} className="block text-sm text-ink-700">
            {note}
          </span>
        )}
      </span>
      <input
        type="checkbox"
        role="switch"
        aria-label={label}
        aria-describedby={note === undefined ? undefined : noteId}
        checked={checked}
        onChange={(event) => {
          onChange(event.target.checked);
        }}
      />
      <span className="switch" aria-hidden="true" />
    </div>
  );
}

/** A number, changed with - and +. */
export function Count({
  label,
  note,
  value,
  min,
  max,
  centred = false,
  locked = false,
  onChange,
}: {
  label: string;
  /** What the number means. */
  note?: string;
  value: number;
  min: number;
  max: number;
  /** Label above the buttons, for the main options. */
  centred?: boolean;
  locked?: boolean;
  onChange: (value: number) => void;
}) {
  if (locked) return <Fixed label={label} value={String(value)} note={note} />;
  return (
    <div
      className={
        centred
          ? 'flex flex-col items-center'
          : 'card-row flex items-center justify-between gap-2 px-3 py-1.5'
      }
    >
      <span className="min-w-0">
        <span className={centred ? 'group-title' : 'block font-extrabold'} aria-hidden="true">
          {label}
        </span>
        {note === undefined ? null : <span className="block text-sm text-ink-700">{note}</span>}
      </span>
      <Stepper label={label} value={value} min={min} max={max} onChange={onChange} />
    </div>
  );
}

/** Options or text that most people do not need, folded away. */
export function Fold({
  title,
  open = false,
  testId,
  children,
}: {
  title: string;
  /** Open from the start. */
  open?: boolean;
  testId?: string;
  children: ReactNode;
}) {
  return (
    <details className="fold" open={open} data-testid={testId}>
      <summary>
        {title}
        <Art name="chevron" size={18} />
      </summary>
      <div className="fold-body">{children}</div>
    </details>
  );
}
