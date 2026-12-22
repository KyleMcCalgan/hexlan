import { useState } from 'react';
import type { Action, GameHints, GameView, Resource } from '@/engine';
import { t } from '@/i18n';
import { Button } from '../components/Button';
import { Stepper } from '../components/Stepper';
import { RESOURCE_LIST, resourceName } from './format';

interface DiscardPanelProps {
  view: GameView;
  hints: GameHints;
  run: (action: Action) => void;
}

/** Shown to a seat that must discard after a 7. */
export function DiscardPanel({ view, hints, run }: DiscardPanelProps) {
  const [chosen, setChosen] = useState<Record<Resource, number>>({
    brick: 0,
    lumber: 0,
    wool: 0,
    grain: 0,
    ore: 0,
  });
  const hand = view.me?.hand;
  if (hints.discardOwed === 0 || hand === undefined) return null;
  const total = RESOURCE_LIST.reduce((n, r) => n + chosen[r], 0);
  return (
    <>
      <div data-testid="discard" className="flex flex-col gap-2">
        <p>{t('discard.help', { count: hints.discardOwed, n: total })}</p>
        <div className="grid grid-cols-[auto_auto] justify-between gap-y-2">
          {RESOURCE_LIST.map((r) => (
            <Stepper
              key={r}
              label={resourceName(r)}
              art={r}
              value={chosen[r]}
              min={0}
              max={hand[r]}
              onChange={(n) => {
                setChosen((c) => ({ ...c, [r]: n }));
              }}
            />
          ))}
        </div>
        <Button
          variant="primary"
          disabledReason={
            total === hints.discardOwed
              ? undefined
              : t('discard.help', { count: hints.discardOwed, n: total })
          }
          onClick={() => {
            run({
              type: 'DISCARD',
              cards: Object.fromEntries(
                RESOURCE_LIST.filter((r) => chosen[r] > 0).map((r) => [r, chosen[r]]),
              ),
            });
          }}
        >
          {t('discard.confirm')}
        </Button>
      </div>
    </>
  );
}
