import { t } from '@/i18n';
import { Button } from '../components/Button';
import { ruleText } from '../game/dev-cards';
import { resourceName } from '../game/format';
import { MonopolyTiles } from '../game/MonopolyTiles';
import type { CardStepProps } from './card-step';
import { HandRow } from './HandRow';
import { Sheet } from './Sheet';

/** Monopoly: name one resource, then take all of it. */
export function MonopolySheet({ view, form, onForm, onPlay, onClose, onBack }: CardStepProps) {
  const chosen = form.monopoly;
  return (
    <Sheet
      title={t('dev.monopoly')}
      onClose={onClose}
      testId="monopoly"
      hand={
        <HandRow
          view={view}
          label={(r, n) => t('upright.inHand', { resource: t(`resource.${r}`), n })}
          onTap={() => undefined}
        />
      }
      actions={
        <>
          <Button variant="danger" className="grow" onClick={onBack}>
            {t('act.cancel')}
          </Button>
          <Button
            variant="confirm"
            className="grow"
            disabledReason={chosen === null ? t('dev.need.resource') : undefined}
            onUnavailable={() => undefined}
            onClick={() => {
              if (chosen !== null) onPlay({ type: 'PLAY_MONOPOLY', resource: chosen });
            }}
          >
            {chosen === null
              ? t('dev.confirm')
              : t('dev.takeAll', { resource: resourceName(chosen) })}
          </Button>
        </>
      }
    >
      <p className="up-rule">{ruleText('monopoly', view)}</p>
      <MonopolyTiles
        chosen={chosen}
        onChoose={(monopoly) => {
          onForm({ monopoly });
        }}
      />
    </Sheet>
  );
}
