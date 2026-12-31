import { useState } from 'react';
import { t } from '@/i18n';
import { Art } from '../art';
import { Button } from '../components/Button';

/** Both streaks side by side: days played in a row and days won in a row. */
export function Streaks({ played, won }: { played: number; won: number }) {
  return (
    <dl className="daily-streaks">
      <div data-testid="days-played">
        <dt>{t('daily.playedLong')}</dt>
        <dd>
          <Art name="dice" size={28} />
          {played}
        </dd>
      </div>
      <div data-testid="days-won">
        <dt>{t('daily.wonLong')}</dt>
        <dd>
          <Art name="laurel" size={28} />
          {won}
        </dd>
      </div>
    </dl>
  );
}

export function ShareDay({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      onClick={() => {
        if (typeof navigator.share === 'function') {
          void navigator.share({ text }).catch(() => undefined);
          return;
        }
        void navigator.clipboard
          .writeText(text)
          .then(() => {
            setCopied(true);
          })
          .catch(() => undefined);
      }}
    >
      {copied ? t('common.copied') : t('daily.share')}
    </Button>
  );
}
