import { useContext, type ReactNode } from 'react';
import type { GameView } from '@/engine';
import { t } from '@/i18n';
import type { TurnTimes } from '@/session';
import { ComputerContext } from '../opponent/ComputerSign';
import { SeatLabel } from './SeatLabel';
import { st } from './summary-text';
import { paceOf, timeParts, timeRows, timeText, type TimeRow } from './times';

/** A time with large numbers and small units. */
function BigTime({ ms }: { ms: number }) {
  return (
    <span className="big-time">
      {timeParts(ms).map(({ n, unit }) => (
        <span key={unit}>
          <b>{n}</b> {unit}{' '}
        </span>
      ))}
    </span>
  );
}

const PARTS = ['roll', 'play'] as const;
const partOf = (row: TimeRow, part: (typeof PARTS)[number]) =>
  part === 'roll' ? row.rollMs : row.playMs;

/** One player's time as a bar in two parts, one striped and one plain. `longest` is what fills the whole width. */
function TimeBar({ row, longest }: { row: TimeRow; longest: number }) {
  return (
    <span className="time-bar" aria-hidden="true">
      {PARTS.map((part) => (
        <i
          key={part}
          data-part={part}
          style={{ width: `${(partOf(row, part) / longest) * 100}%` }}
        />
      ))}
    </span>
  );
}

/** The two parts as times, each with its pattern. */
function PartTimes({ row }: { row: TimeRow }) {
  return (
    <span className="time-parts">
      {PARTS.map((part) => (
        <span key={part}>
          <i className="time-key" data-part={part} />
          <span className="sr-only">{st(`time.${part}`)}</span> {timeText(partOf(row, part))}
        </span>
      ))}
    </span>
  );
}

function Key() {
  return (
    <ul className="recap-foot" aria-hidden="true">
      {PARTS.map((part) => (
        <li key={part}>
          <i className="time-key" data-part={part} />
          {st(`time.${part}`)}
        </li>
      ))}
      <li>{st('time.opening')}</li>
    </ul>
  );
}

/** How long everybody took: before the roll, and from the roll until the turn was handed on. */
export function TimePage({ view, times }: { view: GameView; times: TurnTimes }) {
  const computer = useContext(ComputerContext);
  // The computer waits on purpose, so there is nothing to compare with.
  const rows = timeRows(
    times,
    view.seatOrder.filter((seat) => seat !== computer?.seat),
  );
  const [only] = rows;
  const longest = Math.max(1, ...rows.map((r) => r.totalMs));
  if (only !== undefined && rows.length === 1)
    return <Alone view={view} row={only} longest={longest} />;
  const { quick, slow } = paceOf(rows);
  return (
    <>
      <ul className="recap-rows" data-testid="times">
        {rows.map((row) => (
          <li key={row.seat} className="recap-row time-row">
            <span className="time-who">
              <SeatLabel view={view} seat={row.seat} size={22} />
              {row.seat === quick || row.seat === slow ? (
                <span className="chip chip-award">
                  {st(row.seat === quick ? 'time.quick' : 'time.slow')}
                </span>
              ) : null}
            </span>
            <TimeBar row={row} longest={longest} />
            <BigTime ms={row.totalMs} />
            <span className="time-facts recap-word">
              <PartTimes row={row} />
              <span className="time-parts">
                <span>
                  {st('time.average', {
                    time: row.averageMs === null ? '–' : timeText(row.averageMs),
                  })}
                </span>
                {row.longest === null ? null : (
                  <span>
                    {st('time.longest', { time: timeText(row.longest.ms), n: row.longest.turn })}
                  </span>
                )}
              </span>
            </span>
          </li>
        ))}
      </ul>
      <Key />
    </>
  );
}

/** Against the computer: the person's own times, larger. */
function Alone({ view, row, longest }: { view: GameView; row: TimeRow; longest: number }) {
  const tile = (title: string, value: ReactNode, foot: string | null) => (
    <li className="moment">
      <h3>{title}</h3>
      {value}
      <span className="recap-word">{foot}</span>
    </li>
  );
  return (
    <>
      <div className="time-alone" data-testid="times">
        <div className="recap-row time-row">
          <span className="time-who">
            <SeatLabel view={view} seat={row.seat} size={22} />
          </span>
          <TimeBar row={row} longest={longest} />
          <BigTime ms={row.totalMs} />
          <span className="time-facts recap-word">
            <PartTimes row={row} />
          </span>
        </div>
        <ul>
          {tile(st('time.averageTitle'), <BigTime ms={row.averageMs ?? 0} />, null)}
          {tile(
            st('time.longestTitle'),
            <BigTime ms={row.longest?.ms ?? 0} />,
            row.longest === null ? null : t('sum.turn', { n: row.longest.turn }),
          )}
        </ul>
      </div>
      <Key />
    </>
  );
}
