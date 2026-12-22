import type { ReactNode } from 'react';
import type { GameView, SeatId } from '@/engine';
import { t } from '@/i18n';
import { Art, type ArtName } from '../art';
import { SeatLabel } from './SeatLabel';

export interface Column {
  id: string;
  label: string;
  art?: ArtName;
  /** The label is only read out; the picture stands for it. */
  pictureOnly?: boolean;
  /** The number the row is about. */
  strong?: boolean;
  cell: (seat: SeatId) => ReactNode;
}

/** One block of the summary: a heading, a line that explains it, and what belongs to it. */
export function Section({
  title,
  help,
  children,
}: {
  title: string;
  help?: string;
  children: ReactNode;
}) {
  return (
    <section className="card-row sum-section">
      <h3 className="text-lg leading-tight">{title}</h3>
      {help === undefined ? null : <p className="text-xs">{help}</p>}
      {children}
    </section>
  );
}

/** One row per player. On a phone held upright the wide ones scroll sideways, the names stay. */
export function SeatTable({
  view,
  seats,
  columns,
  label,
}: {
  view: GameView;
  seats: readonly SeatId[];
  columns: readonly Column[];
  label: string;
}) {
  return (
    <div className="sum-scroll" tabIndex={0} role="group" aria-label={label}>
      <table className="sum-table">
        <thead>
          <tr>
            <th scope="col">
              <span className="sr-only">{t('score.player')}</span>
            </th>
            {columns.map((c) => (
              <th key={c.id} scope="col">
                {c.art === undefined ? null : <Art name={c.art} size={22} className="mx-auto" />}
                <span className={c.pictureOnly === true ? 'sr-only' : ''}>{c.label}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {seats.map((seat) => (
            <tr key={seat}>
              <th scope="row">
                <SeatLabel view={view} seat={seat} />
              </th>
              {columns.map((c) => (
                <td key={c.id} className={c.strong === true ? 'sum-strong' : ''}>
                  {c.cell(seat)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Nothing is shown quieter than something, so the numbers that matter stand out. */
export function Count({ n }: { n: number }) {
  return n === 0 ? <span className="sum-zero">0</span> : <>{n}</>;
}
