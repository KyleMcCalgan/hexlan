import { useEffect, useRef, useState } from 'react';
import { t } from '@/i18n';
import type { ScanError } from '@/platform';
import { useCapabilitiesStore } from '@/stores';
import { Button } from './Button';

interface QrScanPanelProps {
  /** Called with each QR text the camera reads. */
  onText: (text: string) => void;
  startLabel: string;
}

/** Opens the camera on demand and reports QR codes. The text fields stay the fallback. */
export function QrScanPanel({ onText, startLabel }: QrScanPanelProps) {
  const scanner = useCapabilitiesStore((s) => s.scanner);
  const videoRef = useRef<HTMLVideoElement>(null);
  const stopRef = useRef<(() => void) | null>(null);
  const onTextRef = useRef(onText);
  const [active, setActive] = useState(false);
  const [error, setError] = useState<ScanError | null>(null);

  useEffect(() => {
    onTextRef.current = onText;
  }, [onText]);

  const stop = () => {
    stopRef.current?.();
    stopRef.current = null;
    setActive(false);
  };
  useEffect(
    () => () => {
      stopRef.current?.();
      stopRef.current = null;
    },
    [],
  );

  const start = async () => {
    const video = videoRef.current;
    if (scanner === null || video === null) return;
    setError(null);
    setActive(true);
    const started = await scanner.start(video, (text) => {
      onTextRef.current(text);
    });
    if (started.ok) {
      stopRef.current = started.stop;
    } else {
      setActive(false);
      setError(started.error);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <video
        ref={videoRef}
        data-testid="scan-video"
        playsInline
        muted
        className={active ? 'w-full max-w-72 border border-ink-900/20' : 'hidden'}
      />
      {active ? <p>{t('scan.hint')}</p> : null}
      {error === null ? null : <p role="alert">{t(`scan.error.${error}`)}</p>}
      {active ? (
        <Button onClick={stop}>{t('scan.stop')}</Button>
      ) : (
        <Button
          onClick={() => {
            void start();
          }}
          disabledReason={scanner?.available !== true ? t('scan.error.unsupported') : undefined}
        >
          {startLabel}
        </Button>
      )}
    </div>
  );
}
