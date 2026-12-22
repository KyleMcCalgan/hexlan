import { useEffect, useId, useRef, type ReactNode } from 'react';
import { t } from '@/i18n';
import { Art } from '../art';

interface DialogProps {
  title: string;
  /** Leave it out when the player has to answer: there is no close button and Esc does nothing. */
  onClose?: (() => void) | undefined;
  /** On the game screen the dialog keeps clear of the resource tokens. */
  game?: boolean;
  /** For lists that need more room across. */
  wide?: boolean;
  /** Nearly the whole screen, for pages of tables and charts. */
  full?: boolean;
  /** A golden ribbon, for the winner. */
  gold?: boolean;
  testId?: string;
  children: ReactNode;
}

/**
 * The one dialog of the app: a cream panel under a ribbon title, dimming everything behind it. The browser's own
 * modal dialog keeps the focus inside and the rest of the page out of reach.
 */
export function Dialog({
  title,
  onClose,
  game = false,
  wide = false,
  full = false,
  gold = false,
  testId,
  children,
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (dialog === null) return;
    if (!dialog.open) dialog.showModal();
    // Start at the dialog itself, so no button looks chosen before the player does anything.
    dialog.focus();
    return () => {
      dialog.close();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      tabIndex={-1}
      aria-labelledby={titleId}
      data-testid={testId}
      className={`dialog ui-scale ${game ? 'dialog-game' : ''} ${wide ? 'dialog-wide' : ''} ${full ? 'dialog-full' : ''} ${gold ? 'dialog-gold' : ''}`}
      onCancel={(event) => {
        event.preventDefault();
        onClose?.();
      }}
      onClick={(event) => {
        if (event.target === ref.current) onClose?.();
      }}
    >
      <div className="dialog-frame">
        <div className="dialog-title">
          <h2 id={titleId} className="ribbon px-6 text-lg">
            {title}
          </h2>
        </div>
        {onClose === undefined ? null : (
          <button
            type="button"
            aria-label={t('bar.close')}
            className="btn btn-danger dialog-close"
            onClick={onClose}
          >
            <Art name="cross" size={20} />
          </button>
        )}
        <div className="dialog-body" tabIndex={0}>
          {children}
        </div>
      </div>
    </dialog>
  );
}
