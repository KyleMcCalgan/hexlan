import type { ReactNode } from 'react';
import type { GameView, Resource } from '@/engine';
import { t } from '@/i18n';
import { Art } from '../art';
import { RESOURCE_LIST } from '../game/format';
import { useDelta } from '../game/use-delta';

type Counts = Partial<Record<Resource, number>>;

interface HandRowProps {
  view: GameView;
  /** Cards still on their way: in the hand already, but not shown yet. */
  coming?: Counts;
  /** Cards chosen to be given away. They leave the count and stand in a red badge. */
  taken?: Counts;
  /** Tokens that cannot be used now. They are grey but still answer a tap, so the reason can be told. */
  off?: (resource: Resource) => boolean;
  /** What a tap on the token does, for a screen reader. `n` is the number that is shown. */
  label: (resource: Resource, n: number) => string;
  /** Something small under each token, such as the bank's rate. */
  under?: (resource: Resource) => ReactNode;
  /** Leave it out where the hand is only there to be read. */
  onTap?: (resource: Resource) => void;
}

/**
 * The player's five resources in one row. It has the same place in every state of the upright screen: what the
 * question is about stands above it, and the buttons that answer it below.
 */
export function HandRow({ view, coming = {}, taken = {}, off, label, under, onTap }: HandRowProps) {
  const hand = view.me?.hand;
  if (hand === undefined) return null;
  const held = (r: Resource) => Math.max(0, hand[r] - (coming[r] ?? 0));
  const total = RESOURCE_LIST.reduce((sum, r) => sum + held(r), 0);
  const limit = view.config.discardLimit;
  const over = total > limit && view.turn.phase !== 'GAME_OVER';
  return (
    <div data-testid="hand" data-board-avoid="">
      <ul className="hand up-hand" data-over={over}>
        {RESOURCE_LIST.map((r) => (
          <Token
            key={r}
            resource={r}
            held={held(r)}
            taken={taken[r] ?? 0}
            off={off?.(r) ?? false}
            label={label(r, held(r) - (taken[r] ?? 0))}
            under={under?.(r)}
            onTap={
              onTap === undefined
                ? undefined
                : () => {
                    onTap(r);
                  }
            }
          />
        ))}
      </ul>
      <p role="status" className="sr-only">
        {over ? t('hud.overLimit', { n: total, limit }) : ''}
      </p>
    </div>
  );
}

function Token({
  resource,
  held,
  taken,
  off,
  label,
  under,
  onTap,
}: {
  resource: Resource;
  held: number;
  taken: number;
  off: boolean;
  label: string;
  under: ReactNode;
  onTap: (() => void) | undefined;
}) {
  const { delta, change } = useDelta(held);
  const look = `pill ${off || (held === 0 && delta === 0) ? 'pill-empty' : ''} ${taken > 0 ? 'up-given' : delta > 0 ? 'pill-active' : ''}`;
  const face = (
    <>
      <Art name={resource} size={28} />
      {/* The label says the number too, in words. */}
      <span className="count" aria-hidden="true">
        {held - taken}
      </span>
    </>
  );
  return (
    <li className="relative" data-testid={`hand-${resource}`}>
      {onTap === undefined ? (
        <span data-hand={resource} className={look}>
          <span className="sr-only">{label}</span>
          {face}
        </span>
      ) : (
        <button
          type="button"
          data-hand={resource}
          className={look}
          aria-label={label}
          aria-disabled={off || undefined}
          onClick={onTap}
        >
          {face}
        </button>
      )}
      {taken > 0 ? (
        <span className="delta delta-loss up-badge" aria-hidden="true">{`−${taken}`}</span>
      ) : delta === 0 ? null : (
        <span
          key={change}
          className={`delta up-badge ${delta < 0 ? 'delta-loss' : ''}`}
          aria-hidden="true"
        >
          {delta > 0 ? `+${delta}` : `−${-delta}`}
        </span>
      )}
      {under === undefined ? null : <span className="up-under">{under}</span>}
    </li>
  );
}
