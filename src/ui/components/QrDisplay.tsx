import { useState } from 'react';
import { t } from '@/i18n';
import { Button } from './Button';
import { QrCode } from './QrCode';

/** A QR code to be scanned from another screen: big by default, and full-screen after a tap on it. */
export function QrDisplay({ text, label }: { text: string; label: string }) {
  const [big, setBig] = useState(false);
  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        className="qr-tap"
        aria-label={t('qr.enlarge')}
        onClick={() => {
          setBig(true);
        }}
      >
        <QrCode text={text} label={label} />
      </button>
      {big ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={label}
          data-testid="qr-big"
          className="qr-full"
          onClick={() => {
            setBig(false);
          }}
        >
          <QrCode text={text} label={label} />
          <div className="qr-full-text">
            <p>{t('qr.bigHint')}</p>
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
        </div>
      ) : null}
    </div>
  );
}
