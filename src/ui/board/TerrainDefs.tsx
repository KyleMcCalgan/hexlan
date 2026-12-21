import { SEATS, type Seat } from './preview-data';
import { SeatMarker } from './SeatMarker';

const STROKE = 'fill-none stroke-ink-900';

function pieceBody(kind: 'settlement' | 'city') {
  return kind === 'settlement'
    ? '-7,6 -7,-1 0,-8 7,-1 7,6'
    : '-9,7 -9,0 -3,0 -3,-6 1,-10 5,-6 5,0 9,0 9,7';
}

/**
 * Shared `<defs>`: one pattern per terrain (fill plus a hatch/stipple so terrain reads without colour),
 * the sea pattern and the piece symbols. Render once per page, then reference with url(#...) and <use>.
 */
export function TerrainDefs() {
  return (
    <svg width="0" height="0" aria-hidden="true" focusable="false" className="absolute">
      <defs>
        <pattern id="pattern-lumber" width="8" height="8" patternUnits="userSpaceOnUse">
          <rect width="8" height="8" className="fill-terrain-lumber" />
          <path
            d="M-2 2 L2 -2 M0 8 L8 0 M6 10 L10 6"
            className={STROKE}
            strokeWidth="1"
            strokeOpacity="0.4"
          />
        </pattern>
        <pattern id="pattern-wool" width="8" height="8" patternUnits="userSpaceOnUse">
          <rect width="8" height="8" className="fill-terrain-wool" />
          <circle cx="2" cy="2" r="0.9" className="fill-ink-900" fillOpacity="0.45" />
          <circle cx="6" cy="6" r="0.9" className="fill-ink-900" fillOpacity="0.45" />
        </pattern>
        <pattern id="pattern-grain" width="8" height="8" patternUnits="userSpaceOnUse">
          <rect width="8" height="8" className="fill-terrain-grain" />
          <path
            d="M-2 2 L2 -2 M0 8 L8 0 M6 10 L10 6 M0 0 L8 8 M-2 6 L2 10 M6 -2 L10 2"
            className={STROKE}
            strokeWidth="0.8"
            strokeOpacity="0.35"
          />
        </pattern>
        <pattern id="pattern-brick" width="8" height="8" patternUnits="userSpaceOnUse">
          <rect width="8" height="8" className="fill-terrain-brick" />
          <path
            d="M0 2 Q2 0 4 2 T8 2 M0 6 Q2 4 4 6 T8 6"
            className={STROKE}
            strokeWidth="1"
            strokeOpacity="0.4"
          />
        </pattern>
        <pattern id="pattern-ore" width="8" height="8" patternUnits="userSpaceOnUse">
          <rect width="8" height="8" className="fill-terrain-ore" />
          <path
            d="M1 7 L3.5 2.5 L6 7 Z"
            className={STROKE}
            strokeWidth="0.9"
            strokeOpacity="0.45"
          />
        </pattern>
        <pattern id="pattern-desert" width="8" height="8" patternUnits="userSpaceOnUse">
          <rect width="8" height="8" className="fill-terrain-desert" />
          <circle cx="2" cy="6" r="0.5" className="fill-ink-900" fillOpacity="0.4" />
          <circle cx="6" cy="2" r="0.5" className="fill-ink-900" fillOpacity="0.4" />
        </pattern>
        <pattern id="pattern-sea" width="16" height="12" patternUnits="userSpaceOnUse">
          <rect width="16" height="12" className="fill-sea-300" />
          <path
            d="M0 4 Q2 2 4 4 T8 4 M8 10 Q10 8 12 10 T16 10"
            className={STROKE}
            strokeWidth="0.8"
            strokeOpacity="0.22"
          />
        </pattern>
        {SEATS.flatMap((seat: Seat) =>
          (['settlement', 'city'] as const).map((kind) => (
            <symbol
              key={`${kind}-${seat}`}
              id={`piece-${kind}-${seat}`}
              viewBox="-12 -12 24 24"
              overflow="visible"
            >
              <polygon
                points={pieceBody(kind)}
                className={`stroke-ink-900 ${['fill-seat-1', 'fill-seat-2', 'fill-seat-3', 'fill-seat-4'][seat - 1] ?? ''}`}
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
              <SeatMarker seat={seat} x={0} y={2} r={2.3} inverse />
            </symbol>
          )),
        )}
      </defs>
    </svg>
  );
}
