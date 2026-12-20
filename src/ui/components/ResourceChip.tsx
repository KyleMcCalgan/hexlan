import { t, type StringKey } from '@/i18n';
import type { Terrain } from '../board/preview-data';

const NAME: Record<Terrain, StringKey> = {
  timber: 'resource.timber',
  fleece: 'resource.fleece',
  grain: 'resource.grain',
  clay: 'resource.clay',
  stone: 'resource.stone',
  barren: 'terrain.barren',
};

interface ResourceChipProps {
  terrain: Terrain;
  count?: number | undefined;
}

/** Shows the resource pattern as well as its name, so it never relies on colour alone. Needs <TerrainDefs/> on the page. */
export function ResourceChip({ terrain, count }: ResourceChipProps) {
  return (
    <span className="inline-flex min-h-9 items-center gap-2 rounded-sm border border-ink-900/20 bg-paper-50 px-2">
      <svg
        width="22"
        height="22"
        aria-hidden="true"
        className="rounded-sm border border-ink-900/30"
      >
        <rect width="22" height="22" fill={`url(#pattern-${terrain})`} />
      </svg>
      <span>{t(NAME[terrain])}</span>
      {count === undefined ? null : <span className="font-bold tabular-nums">{count}</span>}
    </span>
  );
}
