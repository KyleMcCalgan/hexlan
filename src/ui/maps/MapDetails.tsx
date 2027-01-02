import { useState } from 'react';
import { t } from '@/i18n';
import { MAP_LIMITS } from '@/session';
import { useMapStore, useScreenStore, type MapDraft } from '@/stores';
import { Art } from '../art';
import { Button } from '../components/Button';
import { Dialog } from '../components/Dialog';
import { hasTag, sameTag, tagsInUse, tidyTag, type KeptMap } from './list';
import { MapAuthor, playedText, sizeText } from './MapFacts';
import { MapThumb } from './MapThumb';
import { TAG_IDEAS } from './tags';

/** One map: its name and tags, and everything that can be done with it. Changes are kept at once. */
export function MapDetails({
  entry,
  plays,
  isCopy,
  error,
  onPlay,
  needName,
  onCopy,
  onRemove,
  onClose,
}: {
  entry: KeptMap;
  plays: number;
  /** It was made a moment ago, from the map that was open before. */
  isCopy: boolean;
  error: string | null;
  /** Null while this player is in a game that they cannot change. */
  onPlay: (() => void) | null;
  /** Nobody can host without a name. */
  needName: boolean;
  onCopy: () => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const navigate = useScreenStore((s) => s.navigate);
  const { save, setEditing, setFavourite } = useMapStore.getState();
  const { map, favourite } = entry;
  const [name, setName] = useState(map.name);
  const change = (patch: Partial<MapDraft>) => {
    save({ ...map, ...patch }, entry.id);
  };
  return (
    <Dialog
      title={<span className="truncate">{map.name}</span>}
      onClose={onClose}
      testId="map-details"
    >
      <div className="map-details map-wide">
        <div className="map-side">
          <MapThumb shape={map} />
          <div className="map-facts text-center">
            <MapAuthor entry={entry} />
            <p>{sizeText(entry)}</p>
            <p>{playedText(plays)}</p>
            {map.fog === undefined ? null : (
              <p>
                {t(
                  `maps.fog${map.fogged === undefined ? '' : 'Some'}.${map.fog.tiles !== true ? 'numbers' : map.fog.numbers === true ? 'both' : 'tiles'}`,
                  { n: map.fogged?.length ?? 0 },
                )}
              </p>
            )}
            {map.supplies === undefined ? null : <p>{t('maps.supplies')}</p>}
          </div>
        </div>
        <div className="map-side">
          {isCopy ? (
            <p role="status" className="menu-notice text-sm">
              {t('maps.copied')}
            </p>
          ) : null}
          {error === null ? null : (
            <p role="alert" className="menu-notice text-sm">
              {error}
            </p>
          )}
          {onPlay === null ? null : (
            <Button
              variant="primary"
              large
              disabledReason={needName ? t('home.nameNeeded') : undefined}
              onClick={onPlay}
            >
              <Art name="play" size={20} />
              {t('maps.play')}
            </Button>
          )}
          <div className="map-actions">
            <Button
              variant={onPlay === null ? 'primary' : 'secondary'}
              onClick={() => {
                setEditing(entry.id);
                navigate('map-editor');
              }}
            >
              {t('maps.edit')}
            </Button>
            <Button onClick={onCopy}>{t('maps.copy')}</Button>
            <button
              type="button"
              className="map-chip map-chip-large"
              aria-pressed={favourite}
              onClick={() => {
                setFavourite(entry.id, !favourite);
              }}
            >
              <Art name="star" size={22} />
              {t('maps.favourite')}
            </button>
            <Button variant="danger" onClick={onRemove}>
              {t('maps.remove')}
            </Button>
          </div>
          <label>
            <span className="group-title block">{t('maps.name')}</span>
            <input
              type="text"
              value={name}
              maxLength={MAP_LIMITS.nameLength}
              className="field text-center"
              aria-invalid={name.trim() === '' || undefined}
              onChange={(event) => {
                const next = event.target.value;
                setName(next);
                if (next.trim() !== '') change({ name: next.trim() });
              }}
            />
          </label>
          {name.trim() === '' ? (
            <p role="alert" className="text-center text-sm font-bold text-bad">
              {t('maps.nameNeeded')}
            </p>
          ) : null}
          <Tags
            tags={map.tags}
            onChange={(tags) => {
              change({ tags });
            }}
          />
        </div>
      </div>
    </Dialog>
  );
}

/** The tags of this map lit among those that could be: the ready-made ones and all in the collection. */
function Tags({ tags, onChange }: { tags: string[]; onChange: (tags: string[]) => void }) {
  const maps = useMapStore((s) => s.maps);
  const [own, setOwn] = useState('');
  // The tags there were when this opened keep their places, also when one is taken off.
  const [first] = useState(tags);
  const [full, setFull] = useState(false);
  const known: string[] = [];
  for (const tag of [...first, ...TAG_IDEAS, ...tagsInUse(maps), ...tags])
    if (!hasTag(known, tag)) known.push(tag);
  const set = (tag: string, on: boolean) => {
    const others = tags.filter((x) => !sameTag(x, tag));
    const tooMany = on && others.length >= MAP_LIMITS.maxTags;
    setFull(tooMany);
    if (!tooMany) onChange(on ? [...others, tag] : others);
    return !tooMany;
  };
  return (
    <fieldset className="min-w-0">
      <legend className="group-title">{t('maps.tags')}</legend>
      <div className="flex flex-wrap gap-2">
        {known.map((tag) => {
          const on = hasTag(tags, tag);
          return (
            <button
              key={tag}
              type="button"
              className="map-chip"
              aria-pressed={on}
              onClick={() => {
                set(tag, !on);
              }}
            >
              {tag}
            </button>
          );
        })}
      </div>
      {full ? (
        <p role="status" className="mt-1 text-sm font-bold">
          {t('maps.tagsFull', { n: MAP_LIMITS.maxTags })}
        </p>
      ) : null}
      <form
        className="mt-2 flex items-start gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const tag = tidyTag(own, known);
          if (tag !== null && set(tag, true)) setOwn('');
        }}
      >
        <input
          type="text"
          className="field min-w-0 grow"
          aria-label={t('maps.tagNew')}
          placeholder={t('maps.tagNew')}
          maxLength={MAP_LIMITS.tagLength}
          value={own}
          onChange={(event) => {
            setOwn(event.target.value);
          }}
        />
        <Button type="submit">{t('maps.tagAdd')}</Button>
      </form>
    </fieldset>
  );
}
