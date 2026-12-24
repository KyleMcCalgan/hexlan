import { useEffect, useId, useRef, type ReactNode } from 'react';
import { t } from '@/i18n';
import { BACK_LEVEL } from '@/stores';
import { Art } from '../art';
import { useBack } from '../hooks/use-back';

/**
 * A cream sheet that rises around the hand (D-087). It does not darken or block the board: the board shrinks to
 * stay in sight above it and can still be moved. From the top down: what it is about, the hand, the buttons.
 */
export function Sheet({
  title,
  onClose,
  onStepBack,
  testId,
  hand,
  actions,
  children,
}: {
  title: ReactNode;
  /** Leave it out when the player has to answer. */
  onClose?: () => void;
  /** In a later step: Esc and the phone's back button go one step back instead of closing the sheet. */
  onStepBack?: () => void;
  testId?: string;
  /** A HandRow. */
  hand: ReactNode;
  /** One or more Buttons with the class `grow`, or `up-main` for the widest. */
  actions: ReactNode;
  children?: ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  const titleId = useId();
  useBack(onStepBack ?? onClose ?? null, BACK_LEVEL.dialog);
  useEffect(() => {
    // The sheet itself, so no button looks chosen before the player does anything.
    ref.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    const back = onStepBack ?? onClose;
    if (back === undefined) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && document.querySelector('dialog[open]') === null) back();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose, onStepBack]);
  return (
    <section
      ref={ref}
      tabIndex={-1}
      role="dialog"
      aria-labelledby={titleId}
      className="up-dock up-sheet"
      data-testid={testId}
      data-board-avoid=""
    >
      <div className="up-title" data-board-avoid="">
        <h2 id={titleId} className="ribbon px-6 text-lg">
          {title}
        </h2>
      </div>
      {onClose === undefined ? null : (
        <button
          type="button"
          aria-label={t('bar.close')}
          className="btn btn-danger up-close"
          data-board-avoid=""
          onClick={onClose}
        >
          <Art name="cross" size={20} />
        </button>
      )}
      {children}
      {hand}
      <div className="up-actions">{actions}</div>
    </section>
  );
}
