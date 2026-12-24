import { useEffect, useState } from 'react';
import { t } from '@/i18n';
import { BACK_LEVEL } from '@/stores';
import { useBack } from '../hooks/use-back';
import { Button } from './Button';
import { QrCode } from './QrCode';

/** A QR code to be scanned from another screen: big by default, and full-screen after a tap on it. */
export function QrDisplay({ text, label }: { text: string; label: string }) {
  const [big, setBig] = useState(false);
  const close = () => {
    setBig(false);
  };
  useBack(big ? close : null, BACK_LEVEL.dialog);
  useEffect(() => {
    if (!big) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setBig(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, [big]);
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
          onClick={close}
        >
          <QrCode text={text} label={label} />
          <div className="qr-full-text">
            <p>{t('qr.bigHint')}</p>
            <Button variant="primary" large onClick={close}>
              {t('qr.close')}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
