import { t } from '@/i18n';
import { SeatMarker } from '../board/SeatMarker';
import type { Seat } from '../board/preview-data';
import { LAND, SAND, WATER } from './ground';

/** A house, a road and the player's shape, standing on `ground`. */
function Pieces({ seat, paint }: { seat: Seat; paint: string }) {
  return (
    <>
      <path className="preview-road-edge" d="M16 60 L58 48" />
      <path className="preview-road" d="M16 60 L58 48" stroke={paint} />
      <g className="preview-house">
        <path d="M22 44 V28 L35 16 L48 28 V44 Z" fill={paint} />
        <path className="preview-roof" d="M19 29 L35 14 L51 29 L48 32 L35 20 L22 32 Z" />
      </g>
      <SeatMarker seat={seat} x={77} y={28} r={11} paint={paint} />
    </>
  );
}

/** What the draft colour looks like on the board: once on land and once on the sea. */
export function PaintPreview({ seat, paint }: { seat: Seat; paint: string }) {
  return (
    <div className="paint-preview" role="img" aria-label={t('picker.preview')}>
      <svg viewBox="0 0 100 70" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <rect width="100" height="70" fill={LAND.fleece} />
        <path d="M60 0 L100 0 L100 70 L44 70 Z" fill={LAND.grain} />
        <path d="M60 0 L44 70" stroke={SAND} strokeWidth="3" />
        <Pieces seat={seat} paint={paint} />
      </svg>
      <svg viewBox="0 0 100 70" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <rect width="100" height="70" fill={WATER.backdrop} />
        <path d="M0 50 Q50 30 100 46 V70 H0 Z" fill={WATER.deep} />
        <path d="M0 0 H46 Q30 18 0 22 Z" fill={WATER.shallow} />
        <Pieces seat={seat} paint={paint} />
      </svg>
    </div>
  );
}
