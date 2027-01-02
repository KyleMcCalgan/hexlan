import type { OrdinaryTerrain } from '@/engine';
import { t } from '@/i18n';
import { terrainRange } from '@/session';
import { Art } from '../../art';
import { CARD_OF } from '../../game/show';

const ORDER: readonly OrdinaryTerrain[] = [
  'forest',
  'pasture',
  'fields',
  'hills',
  'mountains',
  'desert',
];

/** How many tiles of every kind a game on this many tiles gets: one number, or two when the draw decides. */
export function Contents({ tiles }: { tiles: number }) {
  const range = terrainRange(tiles);
  return (
    <ul className="ed-contents" aria-label={t('editor.contents')} data-testid="contents">
      {ORDER.map((kind) => {
        const { min, max } = range[kind];
        const card = CARD_OF[kind];
        const terrain = t(`terrain.${kind}`);
        return (
          <li key={kind}>
            {card === null ? (
              <svg viewBox="0 0 48 48" width="22" height="22" aria-hidden="true" focusable="false">
                <path d="M24 4l17 10v20L24 44 7 34V14z" className="ed-desert" />
              </svg>
            ) : (
              <Art name={card} size={22} />
            )}
            <span aria-hidden="true">{min === max ? min : `${min}–${max}`}</span>
            <span className="sr-only">
              {min === max
                ? t('editor.oneTerrain', { terrain, n: min })
                : t('editor.someTerrain', { terrain, min, max })}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
