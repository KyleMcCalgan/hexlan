import { useState } from 'react';
import { t } from '@/i18n';
import { inspectPairingText } from '@/session';
import { Button } from './Button';
import { checkMessage } from './check-message';

interface PasteBoxProps {
  label: string;
  expect: 'offer' | 'answer';
  /** Called as soon as the box holds a whole code of the right kind; the box is then empty again. */
  onAccept: (text: string) => void;
  testId: string;
}

/** A box for a pasted code, with a Paste button. Like a scanned code, a good one is used at once. */
export function PasteBox({ label, expect, onAccept, testId }: PasteBoxProps) {
  const [value, setValue] = useState('');
  const check = value.trim() === '' ? null : inspectPairingText(value, expect);
  const take = (text: string) => {
    const good = inspectPairingText(text, expect).ok;
    setValue(good ? '' : text);
    if (good) onAccept(text);
  };
  return (
    <div className="flex flex-col gap-2">
      <label className="flex flex-col gap-1 font-bold">
        {label}
        <textarea
          value={value}
          rows={3}
          data-testid={testId}
          onChange={(event) => {
            take(event.target.value);
          }}
          className="field field-code"
        />
      </label>
      {typeof navigator.clipboard.readText === 'function' ? (
        <Button
          onClick={() => {
            void navigator.clipboard
              .readText()
              .then(take)
              .catch(() => undefined);
          }}
        >
          {t('text.paste')}
        </Button>
      ) : null}
      {check === null || check.ok ? null : (
        <p role="alert" data-testid="text-check" className="font-bold text-bad">
          ✗ {checkMessage(check, expect)}
        </p>
      )}
    </div>
  );
}
