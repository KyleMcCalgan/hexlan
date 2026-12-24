import { useId } from 'react';
import { t } from '@/i18n';
import { Art, type ArtName } from '../art';
import { DevCard } from './DevCard';
import { groupKey, type CardGroup } from './dev-cards';

/** A sign on the cards that cannot be played, so that nobody has to tell them by their colour. */
const MARK: Partial<Record<CardGroup['state'], ArtName>> = {
  waiting: 'clock',
  new: 'lock',
  played: 'check',
};

/** The cards in hand side by side, one of which can be chosen. `width` is the widest a card gets. */
export function CardChoices({
  groups,
  chosen,
  width,
  onChoose,
}: {
  groups: readonly CardGroup[];
  chosen: CardGroup | undefined;
  width: number;
  onChoose: (key: string) => void;
}) {
  const name = useId();
  return (
    <fieldset
      className="dev-cards"
      style={{
        gridTemplateColumns: `repeat(${Math.min(5, groups.length)}, minmax(0, ${width}px))`,
      }}
      data-testid="dev-cards"
    >
      <legend className="sr-only">{t('dev.title')}</legend>
      {groups.map((group) => {
        const { type, state, count, note } = group;
        const mark = MARK[state];
        return (
          <label key={groupKey(group)} data-state={state}>
            <input
              type="radio"
              name={name}
              checked={group === chosen}
              onChange={() => {
                onChoose(groupKey(group));
              }}
            />
            <DevCard type={type} />
            {count === 1 ? null : (
              <span className="count dev-card-count">
                <span aria-hidden="true">{`×${count}`}</span>
                <span className="sr-only">{t('dev.count', { n: count })}</span>
              </span>
            )}
            {mark === undefined ? null : (
              <span className="dev-card-mark" aria-hidden="true">
                <Art name={mark} size={32} />
              </span>
            )}
            <span className="dev-card-note">{note}</span>
          </label>
        );
      })}
    </fieldset>
  );
}
