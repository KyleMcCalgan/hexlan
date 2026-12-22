import { useEffect, useState } from 'react';
import type { GameHints, GameView } from '@/engine';
import { t } from '@/i18n';
import { COSTS } from '@/session';
import { Button } from '../components/Button';
import { whyNot } from './CostsPanel';
import { AskCard } from './PlaceCallout';

/** A plus beside the card stack that buys a development card. It asks first, because it spends three cards. */
export function BuyCard({
  view,
  hints,
  onBuy,
  onUnavailable,
}: {
  view: GameView;
  hints: GameHints;
  onBuy: () => void;
  onUnavailable: (reason: string) => void;
}) {
  const [asking, setAsking] = useState(false);
  const reason = whyNot(view, hints, 'devCard');
  const open = asking && reason === undefined;
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAsking(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);
  return (
    <>
      <Button
        variant="confirm"
        className="buy-card"
        aria-label={t('build.do.devCard')}
        aria-expanded={open}
        disabledReason={reason}
        onUnavailable={onUnavailable}
        onClick={() => {
          setAsking(!open);
        }}
      >
        <span aria-hidden="true">+</span>
      </Button>
      {open ? (
        <div
          className="absolute bottom-0 left-[calc(var(--rail)+60px)] z-2 w-max"
          data-testid="buy"
        >
          <AskCard
            label={t('build.do.devCard')}
            cost={COSTS.devCard}
            onConfirm={() => {
              setAsking(false);
              onBuy();
            }}
            onCancel={() => {
              setAsking(false);
            }}
          />
        </div>
      ) : null}
    </>
  );
}
