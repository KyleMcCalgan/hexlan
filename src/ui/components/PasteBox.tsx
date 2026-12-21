import { useMemo } from 'react';
import { t } from '@/i18n';
import { inspectPairingText } from '@/session';
import { Button } from './Button';
import { PairingTextStatus } from './PairingTextStatus';

interface PasteBoxProps {
  label: string;
  expect: 'offer' | 'answer';
  value: string;
  onChange: (text: string) => void;
  testId: string;
}

/** A box for a pasted code, with a Paste button and a live check of what is in it. */
export function PasteBox({ label, expect, value, onChange, testId }: PasteBoxProps) {
  const check = useMemo(
    () => (value.trim() === '' ? null : inspectPairingText(value, expect)),
    [value, expect],
  );
  return (
    <div className="flex flex-col gap-2">
      <label className="flex flex-col gap-1 font-bold">
        {label}
        <textarea
          value={value}
          rows={4}
          data-testid={testId}
          onChange={(event) => {
            onChange(event.target.value);
          }}
          className="break-all border border-ink-900/40 p-2 font-mono text-sm font-normal"
        />
      </label>
      {typeof navigator.clipboard.readText === 'function' ? (
        <Button
          onClick={() => {
            void navigator.clipboard
              .readText()
              .then(onChange)
              .catch(() => undefined);
          }}
        >
          {t('text.paste')}
        </Button>
      ) : null}
      {check === null ? null : <PairingTextStatus check={check} expect={expect} />}
    </div>
  );
}

/** The reason a pasted code cannot be used yet, for a button's `disabledReason`. */
export function pasteReason(
  value: string,
  expect: 'offer' | 'answer',
  empty: string,
): string | undefined {
  if (value.trim() === '') return empty;
  return inspectPairingText(value, expect).ok ? undefined : empty;
}
