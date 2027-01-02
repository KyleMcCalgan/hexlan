import { useMemo } from 'react';
import type { MapShape } from '@/engine';
import { thumbOf } from './thumb';

/** A small picture of a map: its land in a sandy edge, and a mark for every harbour. Its name stands beside it. */
export function MapThumb({ shape, className = '' }: { shape: MapShape; className?: string }) {
  const { viewBox, land, fog, harbours } = useMemo(() => thumbOf(shape), [shape]);
  const all = land.join('');
  return (
    <svg viewBox={viewBox} aria-hidden="true" focusable="false" className={`thumb ${className}`}>
      <path className="thumb-shallow" d={all} />
      <path className="thumb-sand" d={all} />
      {land.map((d, i) => (
        <path key={i} className="thumb-land" d={d} />
      ))}
      {fog === '' ? null : <path className="thumb-fog" d={fog} />}
      <path className="thumb-dock" d={harbours.map((h) => h.dock).join('')} />
      {harbours.map((h) => (
        <circle key={h.dock} className="thumb-harbour" cx={h.at.x} cy={h.at.y} r="3.2" />
      ))}
    </svg>
  );
}
