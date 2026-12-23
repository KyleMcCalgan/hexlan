import { useMemo, useState } from 'react';
import { t } from '@/i18n';
import { useHistoryStore, useMapStore } from '@/stores';
import { Art } from '../art';
import { Button } from '../components/Button';
import {
  MAP_ORDERS,
  NO_FILTER,
  hasTag,
  listMaps,
  playCounts,
  sameTag,
  tagsInUse,
  type KeptMap,
  type MapFilter,
} from './list';
import { MapAuthor, playedText, sizeText } from './MapFacts';
import { MapThumb } from './MapThumb';

/** The collection as cards, with what is needed to find one among many. */
export function MapList({
  chosen,
  onPick,
}: {
  /** The map that is chosen for the game, in the picker. */
  chosen?: string | undefined;
  onPick: (map: KeptMap) => void;
}) {
  const maps = useMapStore((s) => s.maps);
  const games = useHistoryStore((s) => s.games);
  const [filter, setFilter] = useState<MapFilter>(NO_FILTER);
  const plays = useMemo(() => playCounts(games), [games]);
  const shown = useMemo(() => listMaps(maps, filter, plays), [maps, filter, plays]);
  return (
    <>
      {maps.length < 2 ? null : <Filters maps={maps} filter={filter} onChange={setFilter} />}
      {shown.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-3 text-center">
          <p role="status" className="font-bold">
            {t('maps.noMatch')}
          </p>
          <Button
            onClick={() => {
              setFilter({ ...NO_FILTER, order: filter.order });
            }}
          >
            {t('maps.showAll')}
          </Button>
        </div>
      ) : (
        <ul className="map-grid" aria-label={t('maps.list')} data-testid="map-list">
          {shown.map((entry) => (
            <MapCard
              key={entry.id}
              entry={entry}
              plays={plays.get(entry.id) ?? 0}
              chosen={entry.id === chosen}
              onPick={() => {
                onPick(entry);
              }}
            />
          ))}
        </ul>
      )}
    </>
  );
}

function MapCard({
  entry,
  plays,
  chosen,
  onPick,
}: {
  entry: KeptMap;
  plays: number;
  chosen: boolean;
  onPick: () => void;
}) {
  const setFavourite = useMapStore((s) => s.setFavourite);
  const { map, favourite } = entry;
  return (
    <li className="map-card">
      <button
        type="button"
        className="card-row"
        data-chosen={chosen}
        aria-current={chosen || undefined}
        onClick={onPick}
      >
        <MapThumb shape={map} />
        <span className="map-card-text">
          <span className="map-name">{map.name}</span>
          <span className="map-facts">
            <MapAuthor entry={entry} />
            <span className="block">{sizeText(entry)}</span>
            {plays === 0 ? null : <span className="block">{playedText(plays)}</span>}
          </span>
          {map.tags.length === 0 ? null : (
            <span className="map-tags">
              {map.tags.map((tag) => (
                <span key={tag} className="map-tag">
                  {tag}
                </span>
              ))}
            </span>
          )}
        </span>
      </button>
      <button
        type="button"
        className="map-star"
        aria-pressed={favourite}
        aria-label={t('maps.favouriteOf', { name: map.name })}
        onClick={() => {
          setFavourite(entry.id, !favourite);
        }}
      >
        <Art name="star" size={26} />
      </button>
    </li>
  );
}

function Filters({
  maps,
  filter,
  onChange,
}: {
  maps: readonly KeptMap[];
  filter: MapFilter;
  onChange: (filter: MapFilter) => void;
}) {
  const tags = tagsInUse(maps);
  return (
    <div className="map-filters">
      <input
        type="search"
        className="field"
        aria-label={t('maps.search')}
        placeholder={t('maps.searchHint')}
        maxLength={40}
        value={filter.search}
        onChange={(event) => {
          onChange({ ...filter, search: event.target.value });
        }}
      />
      <select
        className="field"
        aria-label={t('maps.order')}
        value={filter.order}
        onChange={(event) => {
          const order = MAP_ORDERS.find((o) => o === event.target.value);
          if (order !== undefined) onChange({ ...filter, order });
        }}
      >
        {MAP_ORDERS.map((o) => (
          <option key={o} value={o}>
            {t(`maps.order.${o}`)}
          </option>
        ))}
      </select>
      <div className="map-chips" role="group" aria-label={t('maps.filter')}>
        <button
          type="button"
          className="map-chip"
          aria-pressed={filter.favourites}
          onClick={() => {
            onChange({ ...filter, favourites: !filter.favourites });
          }}
        >
          <Art name="star" size={18} />
          {t('maps.favourites')}
        </button>
        {tags.map((tag) => {
          const on = hasTag(filter.tags, tag);
          return (
            <button
              key={tag}
              type="button"
              className="map-chip"
              aria-pressed={on}
              onClick={() => {
                onChange({
                  ...filter,
                  tags: on ? filter.tags.filter((x) => !sameTag(x, tag)) : [...filter.tags, tag],
                });
              }}
            >
              {tag}
            </button>
          );
        })}
      </div>
    </div>
  );
}
