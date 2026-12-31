import { useEffect, useState } from 'react';
import { t } from '@/i18n';
import { useAppInfoStore, useCapabilitiesStore } from '@/stores';
import { Button } from './Button';

/** "iPhone OS 17.6.1", or what comes closest. */
const system = () =>
  (/(?:iPhone OS|CPU OS|Android|Windows NT|Mac OS X) [\d._]+/.exec(navigator.userAgent)?.[0] ?? '?')
    .replaceAll('_', '.')
    .replace('CPU OS', 'iPad OS');

/**
 * What the connection is doing or did, so that it can be reported from a real device. `afterMs`: shown only when
 * connecting takes longer than that.
 */
export function ConnectionReport({
  read,
  afterMs = 0,
  note,
}: {
  read: () => string[];
  afterMs?: number;
  /** What to do about it. */
  note?: string;
}) {
  const info = useAppInfoStore((s) => s.info);
  const scanner = useCapabilitiesStore((s) => s.scanner);
  const [seconds, setSeconds] = useState(0);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    const timer = window.setInterval(() => {
      setSeconds((n) => n + 1);
    }, 1000);
    return () => {
      window.clearInterval(timer);
    };
  }, []);
  const lines = read();
  if (lines.length === 0 || seconds * 1000 < afterMs) return null;
  const text = [
    `${info?.appVersion ?? '?'} ${info?.platformKind ?? ''}, ${system()}, camera ${scanner?.camera() ?? 'none'}`,
    ...lines,
  ].join('\n');
  return (
    <section data-testid="connection-report" className="card-row flex-col gap-2 p-3">
      {note === undefined ? null : <p role="status">{note}</p>}
      <h2 className="text-lg">{t('pair.report')}</h2>
      <pre className="whitespace-pre-wrap break-all font-mono text-sm">{text}</pre>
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
    </section>
  );
}
