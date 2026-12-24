import { useEffect, useId, useRef, type ReactNode } from 'react';
import { t } from '@/i18n';
import { Art } from '../art';
import { Sprig } from '../art/Scenery';
import { BACK_LEVEL } from '@/stores';
import { useBack } from '../hooks/use-back';

interface DialogProps {
  title: ReactNode;
  /** Leave it out when the player has to answer: there is no close button and Esc does nothing. */
  onClose?: (() => void) | undefined;
  /** In a later step of the dialog: Esc and the phone's back button go one step back instead of closing it. */
  onStepBack?: (() => void) | undefined;
  /** On the game screen the dialog keeps clear of the resource tokens. */
  game?: boolean;
  /** For lists that need more room across. */
  wide?: boolean;
  /** A screen of its own: the sea instead of the game behind it. */
  full?: boolean;
  /** Buttons at the left of the panel, for a dialog of several pages. */
  rail?: ReactNode;
  /** A picture on top of a golden ribbon, for the winner. */
  crown?: ReactNode;
  /** Something small at the top left that must stay in sight, such as the time that is left. */
  corner?: ReactNode;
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
  onStepBack,
  game = false,
  wide = false,
  full = false,
  rail,
  crown,
  corner,
  testId,
  children,
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const back = onStepBack ?? onClose;
  useBack(back ?? null, BACK_LEVEL.dialog);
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
      className={`dialog ui-scale ${game ? 'dialog-game' : ''} ${wide ? 'dialog-wide' : ''} ${full ? 'dialog-full sea' : ''} ${crown === undefined ? '' : 'dialog-gold'}`}
      onCancel={(event) => {
        event.preventDefault();
        back?.();
      }}
      onClose={() => {
        // Chrome on Android closes a dialog by itself at the second back press in a row, without asking.
        const dialog = ref.current;
        if (dialog === null || dialog.open) return;
        dialog.showModal();
        back?.();
      }}
      onClick={(event) => {
        if (event.target === ref.current) onClose?.();
      }}
    >
      {rail}
      <div className="dialog-frame">
        {corner === undefined ? null : <div className="dialog-corner">{corner}</div>}
        <div className="dialog-title">
          {crown}
          {full ? <Sprig /> : null}
          <h2 id={titleId} className={crown === undefined ? 'ribbon px-6 text-lg' : 'award-ribbon'}>
            {title}
          </h2>
          {full ? <Sprig flip /> : null}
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
