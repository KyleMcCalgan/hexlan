import { useId } from 'react';
import { t } from '@/i18n';
import { COSTS } from '@/session';
import { Art } from '../art';
import { Button } from '../components/Button';
import { CardChoices } from '../game/CardChoices';
import type { CardsDialogProps } from '../game/CardsDialog';
import { whyNot } from '../game/CostsPanel';
import { cardGroups, groupKey, playAtOnce, ruleText, type CardGroup } from '../game/dev-cards';
import { RESOURCE_LIST, bundleText } from '../game/format';
import { HandRow } from './HandRow';
import { Sheet } from './Sheet';

/** The cards side by side: a tap chooses one and says what it does. Below the hand one is bought or played. */
export function CardList({
  view,
  hints,
  rolling,
  notNow,
  form,
  onForm,
  onBuy,
  onPlay,
  onClose,
}: CardsDialogProps) {
  const info = useId();
  const groups = cardGroups(view, hints, rolling);
  const card = groups.find((g) => groupKey(g) === form.chosen);
  const reason = notNow ?? whyNot(view, hints, 'devCard');
  const play = ({ type }: CardGroup) => {
    if (type === 'victory_point') return;
    const action = playAtOnce(type);
    if (action !== null) onPlay(action);
    else if (type === 'year_of_plenty' || type === 'monopoly') onForm({ asking: type });
  };
  const buttons = (
    <>
      <Button
        className="grow"
        aria-label={t('dev.buy')}
        aria-describedby={info}
        disabledReason={reason}
        onUnavailable={() => undefined}
        onClick={onBuy}
      >
        <span className="flex flex-col items-center">
          {t('dev.buy')}
          <span className="flex gap-0.5">
            {RESOURCE_LIST.filter((r) => r in COSTS.devCard).map((r) => (
              <Art key={r} name={r} size={20} />
            ))}
          </span>
        </span>
      </Button>
      {groups.length === 0 ? null : (
        <Button
          variant="confirm"
          className="grow text-lg"
          disabledReason={
            card === undefined ? t('dev.choose') : card.state === 'playable' ? undefined : card.note
          }
          onUnavailable={() => undefined}
          onClick={() => {
            if (card !== undefined) play(card);
          }}
        >
          {t('dev.play')}
        </Button>
      )}
    </>
  );
  return (
    <Sheet
      title={t('dev.title')}
      onClose={onClose}
      hand={
        <HandRow
          view={view}
          label={(r, n) => t('upright.inHand', { resource: t(`resource.${r}`), n })}
          onTap={() => undefined}
        />
      }
      actions={
        <div className="up-row" data-testid={groups.length === 0 ? undefined : 'play-row'}>
          {buttons}
        </div>
      }
    >
      {groups.length === 0 ? (
        <p className="up-no-cards">{t('dev.none')}</p>
      ) : (
        <div className="up-cards" data-many={groups.length > 5}>
          <CardChoices
            groups={groups}
            chosen={card}
            width={84}
            onChoose={(chosen) => {
              onForm({ chosen });
            }}
          />
        </div>
      )}
      {groups.length === 0 ? null : (
        <p role="status" className="up-rule">
          {card === undefined ? t('dev.choose') : ruleText(card.type, view)}
        </p>
      )}
      {/* About the Buy button: what it costs, how many are left and why it cannot be pressed. */}
      <p id={info} className="up-buy-info">
        <span className="sr-only">{bundleText(COSTS.devCard)}. </span>
        <span>{t('build.inDeck', { n: view.devDeckCount })}</span>
        {reason === undefined ? null : (
          <span className="text-bad" data-testid="buy-reason">
            {reason}
          </span>
        )}
      </p>
    </Sheet>
  );
}
