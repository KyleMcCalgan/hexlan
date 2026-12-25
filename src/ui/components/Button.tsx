import { useState, type ButtonHTMLAttributes, type Ref } from 'react';

type Variant = 'primary' | 'secondary' | 'confirm' | 'quiet' | 'danger';

const VARIANT: Record<Variant, string> = {
  primary: 'btn-primary',
  secondary: '',
  confirm: 'btn-confirm',
  quiet: 'btn-quiet',
  danger: 'btn-danger',
};

interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'disabled'> {
  variant?: Variant;
  ref?: Ref<HTMLButtonElement>;
  /** Bigger text and height, for the main action of a screen. */
  large?: boolean;
  /** A small round button: icon above a short label. */
  round?: boolean;
  /**
   * When set the button is unavailable. It stays focusable and, when tapped, explains why
   * (design-system.md: "disabled state explains why in a hint when tapped").
   */
  disabledReason?: string | undefined;
  /** Shows the reason somewhere else instead of under the button. */
  onUnavailable?: (reason: string) => void;
}

/** Glossy button, at least 48 x 48 px. Gold is the one main action; green confirms, red stops. */
export function Button({
  variant = 'secondary',
  large = false,
  round = false,
  disabledReason,
  onUnavailable,
  className = '',
  onClick,
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  const [hint, setHint] = useState(false);
  const disabled = disabledReason !== undefined;
  return (
    <span className="inline-flex flex-col gap-1">
      <button
        {...rest}
        type={type}
        aria-disabled={disabled || undefined}
        onClick={(event) => {
          if (disabled) {
            if (onUnavailable === undefined) setHint(true);
            else onUnavailable(disabledReason);
            return;
          }
          setHint(false);
          onClick?.(event);
        }}
        className={[
          'btn',
          VARIANT[variant],
          round ? 'btn-round' : large ? 'min-h-14 text-lg' : '',
          className,
        ].join(' ')}
      >
        {children}
      </button>
      {hint && disabledReason !== undefined ? (
        <span role="status" className="text-sm text-ink-700">
          {disabledReason}
        </span>
      ) : null}
    </span>
  );
}
