import { useState } from 'react';
import { t } from '@/i18n';
import { Button } from './Button';

interface TextCodeProps {
  label: string;
  text: string;
}

/** A code in text form, to copy or read out when the camera will not work. */
export function TextCode({ label, text }: TextCodeProps) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex flex-col gap-1">
      <label className="font-bold">
        {label}
        <textarea
          readOnly
          data-testid="code-text"
          value={text}
          rows={4}
          className="mt-1 block w-full break-all border border-ink-900/40 p-2 font-mono text-sm"
          onFocus={(event) => {
            event.currentTarget.select();
          }}
        />
      </label>
      <Button
        onClick={() => {
          void navigator.clipboard
            .writeText(text)
            .then(() => {
              setCopied(true);
            })
            .catch(() => undefined);
        }}
      >
        {copied ? t('common.copied') : t('common.copy')}
      </Button>
    </div>
  );
}
