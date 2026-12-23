import { t } from '@/i18n';
import { CityShape, HouseShape, RoadShape } from '../board/PieceShapes';
import { SeatMarker } from '../board/SeatMarker';
import type { Seat } from '../board/preview-data';
import { LAND, SAND, SEA } from './ground';

/** A house, a city and a road as on the flat board, and the player's shape, standing on `ground`. */
function Pieces({ seat, paint }: { seat: Seat; paint: string }) {
  return (
    <>
      <RoadShape from={{ x: 4, y: 62 }} to={{ x: 60, y: 54 }} seat={seat} paint={paint} />
      <HouseShape at={{ x: 18, y: 40 }} seat={seat} paint={paint} />
      <CityShape at={{ x: 48, y: 40 }} seat={seat} paint={paint} />
      <SeatMarker seat={seat} x={83} y={34} r={10} paint={paint} />
    </>
  );
}

/** What the draft colour looks like on the board: once on land and once on the sea. */
export function PaintPreview({ seat, paint }: { seat: Seat; paint: string }) {
  return (
    <div className="paint-preview" role="img" aria-label={t('picker.preview')}>
      <svg viewBox="0 0 100 70" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <rect width="100" height="70" fill={LAND.timber} />
        <path d="M60 0 L100 0 L100 70 L44 70 Z" fill={LAND.grain} />
        <path d="M60 0 L44 70" stroke={SAND} strokeWidth="3" />
        <Pieces seat={seat} paint={paint} />
      </svg>
      <svg viewBox="0 0 100 70" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <rect width="100" height="70" fill={SEA} />
        <path className="preview-wave" d="M4 12 q5 -5 10 0 t10 0 M66 60 q5 -5 10 0 t10 0" />
        <Pieces seat={seat} paint={paint} />
      </svg>
    </div>
  );
}
