import { useEffect, useRef, useState } from 'react';
import { t } from '@/i18n';
import type { ScanError } from '@/platform';
import { inspectPairingText, type PairingTextCheck } from '@/session';
import { useCapabilitiesStore } from '@/stores';
import { Button } from './Button';
import { checkMessage } from './PairingTextStatus';
import { STABLE_READS, isStable, nextSeen, type ScanSeen } from './scan-gate';

interface QrScanPanelProps {
  /** Which code this step needs: the host's offer or the joining phone's answer. */
  expect: 'offer' | 'answer';
  startLabel: string;
  /** Called only after a code has been read steadily, checked, and the person confirmed it. */
  onAccept: (text: string) => void;
}

/**
 * Opens the camera on demand. A QR code is only taken when it is one of ours, for this step, intact,
 * and read the same way several times in a row; then the camera stops, what was found is shown, and
 * the person decides. Anything else is ignored with a reason, and scanning goes on.
 */
export function QrScanPanel({ expect, startLabel, onAccept }: QrScanPanelProps) {
  const scanner = useCapabilitiesStore((s) => s.scanner);
  const panelRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const stopRef = useRef<(() => void) | null>(null);
  const seenRef = useRef<ScanSeen | null>(null);
  const doneRef = useRef(false);
  const [active, setActive] = useState(false);
  const [error, setError] = useState<ScanError | null>(null);
  const [seen, setSeen] = useState<ScanSeen | null>(null);
  const [ignored, setIgnored] = useState<string | null>(null);
  const [found, setFound] = useState<{ text: string; check: PairingTextCheck } | null>(null);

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

  const onText = (text: string) => {
    if (doneRef.current) return;
    const check = inspectPairingText(text, expect);
    if (!check.ok) {
      seenRef.current = null;
      setSeen(null);
      setIgnored(checkMessage(check, expect));
      return;
    }
    setIgnored(null);
    const next = nextSeen(seenRef.current, text);
    seenRef.current = next;
    setSeen(next);
    if (isStable(next)) {
      doneRef.current = true;
      stopRef.current?.();
      stopRef.current = null;
      setActive(false);
      setFound({ text, check });
    }
  };
  const onTextRef = useRef(onText);
  useEffect(() => {
    onTextRef.current = onText;
  });

  const start = async () => {
    const video = videoRef.current;
    if (scanner === null || video === null) return;
    doneRef.current = false;
    seenRef.current = null;
    setSeen(null);
    setIgnored(null);
    setFound(null);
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

  // On a small phone the picture opens below the code: bring it into view.
  const shown = active || found !== null;
  useEffect(() => {
    if (shown) panelRef.current?.scrollIntoView({ block: 'center' });
  }, [shown]);

  return (
    <div ref={panelRef} className="flex flex-col gap-2" data-testid="scan-panel">
      <video
        ref={videoRef}
        data-testid="scan-video"
        playsInline
        muted
        className={active ? 'scan-video' : 'hidden'}
      />
      {active ? (
        <>
          <p>{t('scan.hint')}</p>
          <p role="status" data-testid="scan-status">
            {seen === null
              ? t('scan.looking')
              : t('scan.reading', { n: seen.count, total: STABLE_READS })}
          </p>
          {ignored === null ? null : (
            <p role="alert" data-testid="scan-ignored" className="text-bad">
              {t('scan.ignored', { why: ignored })}
            </p>
          )}
          <Button onClick={stop}>{t('scan.stop')}</Button>
        </>
      ) : null}
      {found === null ? null : (
        <div className="card-row flex flex-col gap-2 p-3" data-testid="scan-found">
          <p className="font-bold text-ok">
            ✓ {t('scan.found')}: {checkMessage(found.check, expect)}
          </p>
          <div className="flex flex-col gap-2">
            <Button
              variant="primary"
              large
              onClick={() => {
                const text = found.text;
                setFound(null);
                onAccept(text);
              }}
            >
              {t('scan.use')}
            </Button>
            <Button
              onClick={() => {
                void start();
              }}
            >
              {t('scan.again')}
            </Button>
          </div>
        </div>
      )}
      {error === null ? null : (
        <p role="alert" className="menu-notice">
          {t(`scan.error.${error}`)}
        </p>
      )}
      {active || found !== null ? null : (
        <Button
          variant="primary"
          large
          onClick={() => {
            void start();
          }}
          disabledReason={scanner?.available === true ? undefined : t('scan.error.unsupported')}
        >
          {startLabel}
        </Button>
      )}
    </div>
  );
}
