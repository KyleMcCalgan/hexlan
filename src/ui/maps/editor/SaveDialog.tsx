import { useId, useState } from 'react';
import { t } from '@/i18n';
import { MAP_LIMITS } from '@/session';
import { Art } from '../../art';
import { Button } from '../../components/Button';
import { Dialog } from '../../components/Dialog';
import { TAG_IDEAS } from '../tags';
import { tidy, unique, withTag } from './tags';

interface SaveDialogProps {
  name: string;
  tags: readonly string[];
  /** Tags on other maps of this device. */
  known: readonly string[];
  onSave: (name: string, tags: string[]) => void;
  onClose: () => void;
}

/** The name is filled in already, so that saving takes two taps. */
export function SaveDialog({ name: first, tags: before, known, onSave, onClose }: SaveDialogProps) {
  const [name, setName] = useState(first);
  const [tags, setTags] = useState<readonly string[]>(before);
  const [own, setOwn] = useState('');
  const [offered, setOffered] = useState(() => unique([...before, ...TAG_IDEAS, ...known]));
  const nameId = useId();
  const ownId = useId();
  const tidied = tidy(name, MAP_LIMITS.nameLength);
  const full = tags.length >= MAP_LIMITS.maxTags;
  const add = () => {
    const more = withTag(tags, own);
    if (more === tags) return tags;
    setTags(more);
    setOffered(unique([...offered, ...more]));
    setOwn('');
    return more;
  };
  return (
    <Dialog title={t('editor.save.title')} testId="save-dialog" onClose={onClose}>
      <form
        className="ed-save"
        onSubmit={(e) => {
          e.preventDefault();
          // A tag that is typed but not added yet is meant all the same.
          if (tidied !== '') onSave(tidied, [...add()]);
        }}
      >
        <div>
          <label htmlFor={nameId} className="group-title block">
            {t('editor.save.name')}
          </label>
          <input
            id={nameId}
            className="field"
            value={name}
            maxLength={MAP_LIMITS.nameLength}
            autoComplete="off"
            enterKeyHint="done"
            onChange={(e) => {
              setName(e.target.value);
            }}
          />
        </div>
        <fieldset className="min-w-0">
          <legend className="group-title">{t('editor.save.tags')}</legend>
          <div className="ed-tags">
            {offered.map((tag) => (
              <label key={tag} className="tile">
                <input
                  type="checkbox"
                  checked={tags.includes(tag)}
                  disabled={full && !tags.includes(tag)}
                  onChange={(e) => {
                    setTags(e.target.checked ? withTag(tags, tag) : tags.filter((x) => x !== tag));
                  }}
                />
                <span>{tag}</span>
                <span className="tile-tick" aria-hidden="true">
                  <Art name="check" size={12} />
                </span>
              </label>
            ))}
          </div>
          {full ? (
            <p role="status" className="mt-2 text-sm text-ink-700">
              {t('editor.save.fullTags', { max: MAP_LIMITS.maxTags })}
            </p>
          ) : (
            <div className="mt-2 flex gap-2">
              <label htmlFor={ownId} className="sr-only">
                {t('editor.save.ownTag')}
              </label>
              <input
                id={ownId}
                className="field min-w-0"
                value={own}
                placeholder={t('editor.save.ownTag')}
                maxLength={MAP_LIMITS.tagLength}
                autoComplete="off"
                onChange={(e) => {
                  setOwn(e.target.value);
                }}
                onKeyDown={(e) => {
                  // Enter adds the tag here; it does not save the map yet.
                  if (e.key !== 'Enter' || own.trim() === '') return;
                  e.preventDefault();
                  add();
                }}
              />
              <Button onClick={add}>{t('editor.save.addTag')}</Button>
            </div>
          )}
        </fieldset>
        <div className="ed-save-now">
          <Button
            type="submit"
            variant="primary"
            large
            disabledReason={tidied === '' ? t('editor.save.noName') : undefined}
          >
            <Art name="check" size={22} />
            {t('editor.save')}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
