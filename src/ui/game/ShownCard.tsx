import type { ReactNode } from 'react';
import type { DevCardType, GameView } from '@/engine';
import { t } from '@/i18n';
import { DevCard, DevCardBack } from './DevCard';
import { playedText } from './dev-cards';
import type { Show } from './show';

/** One card for a moment in the middle of the screen, and what happened under it. */
export function ShownCard({
  text,
  gone,
  testId,
  children,
}: {
  text: string;
  /** The card is on its way; the message stays. */
  gone: boolean;
  testId: string;
  children: ReactNode;
}) {
  return (
    <div className="shown" data-testid={testId}>
      <div className={gone ? 'opacity-0' : 'shown-card'} data-shown-card="">
        {children}
      </div>
      <p role="status" className="bubble text-base">
        {text}
      </p>
    </div>
  );
}

/** A development card that somebody has played, for everybody to see. */
export function PlayedCard({
  view,
  played,
  gone,
}: {
  view: GameView;
  played: NonNullable<Show['played']>;
  gone: boolean;
}) {
  return (
    <ShownCard text={playedText(played, view)} gone={gone} testId="played">
      <div className="card-slap">
        <DevCard type={played.card} large />
      </div>
    </ShownCard>
  );
}

/** The card this player has just bought: it turns over, then goes to the others by itself. */
export function BoughtCard({ card, gone }: { card: DevCardType; gone: boolean }) {
  return (
    <ShownCard text={t('dev.youBought', { card: t(`dev.${card}`) })} gone={gone} testId="bought">
      <div className="card-reveal">
        <DevCard type={card} large />
        <span className="card-reveal-back" aria-hidden="true">
          <DevCardBack />
        </span>
      </div>
    </ShownCard>
  );
}
