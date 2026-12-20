import { t, type StringKey } from '@/i18n';
import { hexCenter, hexCorners, toPoints, type Point } from './geometry';
import { NumberToken } from './NumberToken';
import { PREVIEW_HEXES, PREVIEW_PIECES, type PreviewPiece, type Terrain } from './preview-data';

const SIZE = 34;

const TERRAIN_NAME: Record<Terrain, StringKey> = {
  timber: 'resource.timber',
  fleece: 'resource.fleece',
  grain: 'resource.grain',
  clay: 'resource.clay',
  stone: 'resource.stone',
  barren: 'terrain.barren',
};

const SEAT_STROKE = ['stroke-seat-1', 'stroke-seat-2', 'stroke-seat-3', 'stroke-seat-4'] as const;

function pieceCorner(piece: PreviewPiece, offset = 0): Point {
  const corners = hexCorners(hexCenter(piece.hex, SIZE), SIZE);
  return corners[(piece.corner + offset) % 6] ?? { x: 0, y: 0 };
}

function Road({ piece }: { piece: PreviewPiece }) {
  const a = pieceCorner(piece);
  const b = pieceCorner(piece, 1);
  // Draw the road slightly shorter than the edge so it does not touch the pieces at the ends.
  const shrink = 0.2;
  const x1 = a.x + (b.x - a.x) * shrink;
  const y1 = a.y + (b.y - a.y) * shrink;
  const x2 = b.x - (b.x - a.x) * shrink;
  const y2 = b.y - (b.y - a.y) * shrink;
  return (
    <g>
      <line
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        className="stroke-ink-900"
        strokeWidth="7"
        strokeLinecap="butt"
      />
      <line
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        className={SEAT_STROKE[piece.seat - 1] ?? 'stroke-seat-1'}
        strokeWidth="4.2"
        strokeLinecap="butt"
      />
    </g>
  );
}

/** Static preview of the board look. The interactive renderer (hit layer, zoom, legal targets) is P4-M3. */
export function BoardPreview() {
  const corners = PREVIEW_HEXES.flatMap((h) => hexCorners(hexCenter(h, SIZE), SIZE));
  const margin = SIZE * 0.9;
  const minX = Math.min(...corners.map((c) => c.x)) - margin;
  const maxX = Math.max(...corners.map((c) => c.x)) + margin;
  const minY = Math.min(...corners.map((c) => c.y)) - margin;
  const maxY = Math.max(...corners.map((c) => c.y)) + margin;
  const rows = new Map<number, string[]>();
  for (const hex of PREVIEW_HEXES) {
    const list = rows.get(hex.r) ?? [];
    list.push(
      `${t(TERRAIN_NAME[hex.terrain])}${hex.token === null ? '' : ` ${String(hex.token)}`}`,
    );
    rows.set(hex.r, list);
  }
  return (
    <figure className="flex flex-col gap-3">
      <svg
        viewBox={`${minX.toFixed(1)} ${minY.toFixed(1)} ${(maxX - minX).toFixed(1)} ${(maxY - minY).toFixed(1)}`}
        role="img"
        aria-label={t('board.label')}
        data-testid="board-preview"
        className="h-auto w-full rounded-md border border-ink-900/20"
      >
        <rect x={minX} y={minY} width={maxX - minX} height={maxY - minY} fill="url(#pattern-sea)" />
        {PREVIEW_HEXES.map((hex) => (
          <polygon
            key={`${String(hex.q)},${String(hex.r)}`}
            points={toPoints(hexCorners(hexCenter(hex, SIZE), SIZE))}
            fill={`url(#pattern-${hex.terrain})`}
            className="stroke-ink-900"
            strokeWidth="1.2"
            strokeOpacity="0.55"
            strokeLinejoin="round"
          />
        ))}
        {PREVIEW_HEXES.map((hex) => {
          const c = hexCenter(hex, SIZE);
          return hex.token === null ? null : (
            <NumberToken
              key={`t${String(hex.q)},${String(hex.r)}`}
              value={hex.token}
              x={c.x}
              y={c.y}
              size={SIZE}
            />
          );
        })}
        {PREVIEW_PIECES.filter((p) => p.kind === 'road').map((p, i) => (
          <Road key={`road${String(i)}`} piece={p} />
        ))}
        {PREVIEW_PIECES.filter((p) => p.kind !== 'road').map((p, i) => {
          const at = pieceCorner(p);
          const scale = p.kind === 'town' ? 1.5 : 1.3;
          return (
            <use
              key={`piece${String(i)}`}
              href={`#piece-${p.kind}-${String(p.seat)}`}
              x={at.x - 12 * scale}
              y={at.y - 12 * scale}
              width={24 * scale}
              height={24 * scale}
            />
          );
        })}
      </svg>
      <figcaption className="text-sm text-ink-700">{t('board.caption')}</figcaption>
      <details className="text-sm">
        <summary className="min-h-11 cursor-pointer py-2">{t('board.listToggle')}</summary>
        <ul data-testid="board-list" className="list-none pl-0">
          {[...rows.entries()]
            .sort(([a], [b]) => a - b)
            .map(([r, items]) => (
              <li key={r}>{items.join(', ')}</li>
            ))}
        </ul>
      </details>
    </figure>
  );
}
