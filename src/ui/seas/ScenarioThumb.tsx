import { useMemo } from 'react';
import type { ScenarioId } from '@/engine';
import { scenarioPicture } from './scenario-picture';

/** A small picture of a scenario's map. The islands to sail to are golden. */
export function ScenarioThumb({
  id,
  players,
  className = '',
}: {
  id: ScenarioId;
  players: number;
  className?: string;
}) {
  const { viewBox, land, away } = useMemo(() => scenarioPicture(id, players), [id, players]);
  const all = land.join('');
  return (
    <svg viewBox={viewBox} aria-hidden="true" focusable="false" className={`thumb ${className}`}>
      <path className="thumb-shallow" d={all} />
      <path className="thumb-sand" d={all} />
      {land.map((d, i) => (
        <path key={i} className="thumb-land" d={d} />
      ))}
      <path className="thumb-away" d={away} />
    </svg>
  );
}
