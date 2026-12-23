import { t } from '@/i18n';
import { useSessionStore } from '@/stores';
import type { KeptMap } from './list';

export const sizeText = ({ map }: KeptMap): string =>
  t(map.ports.length === 1 ? 'maps.sizeOne' : 'maps.size', {
    tiles: map.tiles.length,
    ports: map.ports.length,
  });

export const playedText = (n: number): string =>
  n === 0 ? t('maps.playedNever') : n === 1 ? t('maps.playedOnce') : t('maps.played', { n });

/** Who has drawn it, when that was somebody else. */
export function MapAuthor({ entry }: { entry: KeptMap }) {
  const me = useSessionStore((s) => s.playerName).trim();
  const { author } = entry.map;
  if (author.trim() === '' || (!entry.received && author === me)) return null;
  return <span className="block truncate">{t('maps.by', { name: author })}</span>;
}
