import { useState } from 'react';
import { t } from '@/i18n';
import { Button } from './Button';
import { QrCode } from './QrCode';

/** A QR code to be scanned from another screen: big by default, and full-screen on request. */
export function QrDisplay({ text, label }: { text: string; label: string }) {
  const [big, setBig] = useState(false);
  return (
    <div className="flex flex-col gap-2">
      <QrCode text={text} label={label} />
      <Button
        onClick={() => {
          setBig(true);
        }}
      >
        {t('qr.enlarge')}
      </Button>
      {big ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={label}
          data-testid="qr-big"
          className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-white p-4"
          onClick={() => {
            setBig(false);
          }}
        >
          <QrCode text={text} label={label} large />
          <p className="max-w-sm text-center text-ink-900">{t('qr.bigHint')}</p>
          <Button
            variant="primary"
            large
            onClick={() => {
              setBig(false);
            }}
          >
            {t('qr.close')}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
