import { useState, type ButtonHTMLAttributes } from 'react';

type Variant = 'primary' | 'secondary' | 'quiet' | 'danger';

const VARIANT: Record<Variant, string> = {
  primary: 'border-accent-600 bg-accent-600 text-paper-50',
  secondary: 'border-ink-900 bg-paper-50 text-ink-900',
  quiet: 'border-transparent bg-transparent text-ink-900 underline underline-offset-4',
  danger: 'border-bad bg-bad text-paper-50',
};

interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'disabled'> {
  variant?: Variant;
  /** 48 px high for primary actions, otherwise 44 px (REQ-UI-03). */
  large?: boolean;
  /**
   * When set the button is unavailable. It stays focusable and, when tapped, explains why
   * (design-system.md: "disabled state explains why in a hint when tapped").
   */
  disabledReason?: string | undefined;
}

export function Button({
  variant = 'secondary',
  large = false,
  disabledReason,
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
            setHint(true);
            return;
          }
          setHint(false);
          onClick?.(event);
        }}
        className={[
          'inline-flex min-w-11 items-center justify-center rounded-md border px-4 font-display',
          'transition-transform duration-(--motion-fast) ease-(--ease-out-quick) active:translate-y-px',
          large ? 'min-h-12' : 'min-h-11',
          VARIANT[variant],
          disabled ? 'opacity-50' : '',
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
