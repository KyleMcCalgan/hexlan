import { useEffect, useRef, useState } from 'react';
import { t } from '@/i18n';
import type { ScanError } from '@/platform';
import { inspectPairingText } from '@/session';
import { useCapabilitiesStore } from '@/stores';
import { Button } from './Button';
import { checkMessage } from './check-message';

interface QrScanPanelProps {
  /** Which code this step needs: the host's offer or the joining phone's answer. */
  expect: 'offer' | 'answer';
  /** The last code is being worked on: no button to scan again yet. */
  busy: boolean;
  onAccept: (text: string) => void;
}

/**
 * The camera, open from the start. The first code that is one of ours, for this step and intact (the code has a
 * checksum) is used at once; anything else is ignored with a reason, and scanning goes on (D-079).
 */
export function QrScanPanel({ expect, busy, onAccept }: QrScanPanelProps) {
  const scanner = useCapabilitiesStore((s) => s.scanner);
  const available = scanner?.available === true;
  const videoRef = useRef<HTMLVideoElement>(null);
  const [active, setActive] = useState(available);
  const [error, setError] = useState<ScanError | null>(available ? null : 'unsupported');
  const [ignored, setIgnored] = useState<string | null>(null);

  /** True when the code was taken. */
  const onText = (text: string): boolean => {
    const check = inspectPairingText(text, expect);
    if (!check.ok) {
      setIgnored(checkMessage(check, expect));
      return false;
    }
    setIgnored(null);
    setActive(false);
    onAccept(text);
    return true;
  };
  const onTextRef = useRef(onText);
  useEffect(() => {
    onTextRef.current = onText;
  });

  useEffect(() => {
    const video = videoRef.current;
    if (!active || scanner === null || video === null) return;
    let over = false;
    let stop: (() => void) | null = null;
    void scanner
      .start(video, (text) => {
        if (!over) over = onTextRef.current(text);
      })
      .then((started) => {
        if (started.ok) {
          // The screen may have closed while the camera was opening.
          if (over) started.stop();
          else stop = started.stop;
        } else if (!over) {
          setActive(false);
          setError(started.error);
        }
      });
    return () => {
      over = true;
      stop?.();
    };
  }, [active, scanner]);

  return (
    <div className="flex flex-col gap-2" data-testid="scan-panel">
      <video
        ref={videoRef}
        data-testid="scan-video"
        playsInline
        muted
        className={active ? 'scan-video' : 'hidden'}
      />
      {active ? (
        <p
          role="status"
          data-testid="scan-status"
          className={`text-center text-sm ${ignored === null ? '' : 'font-bold text-bad'}`}
        >
          {ignored ?? t('scan.looking')}
        </p>
      ) : null}
      {error === null ? null : (
        <p role="alert" className="menu-notice">
          {t(`scan.error.${error}`)}
        </p>
      )}
      {active || busy || !available ? null : (
        <Button
          variant="primary"
          large
          onClick={() => {
            setError(null);
            setActive(true);
          }}
        >
          {t('scan.again')}
        </Button>
      )}
    </div>
  );
}
