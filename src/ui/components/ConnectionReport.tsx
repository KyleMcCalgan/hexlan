import { t } from '@/i18n';

/** What the connection did, shown when it failed so it can be reported from a real device. */
export function ConnectionReport({ lines }: { lines: string[] }) {
  if (lines.length === 0) return null;
  return (
    <section data-testid="connection-report" className="card-row p-3">
      <h2 className="text-lg">{t('pair.report')}</h2>
      <pre className="whitespace-pre-wrap break-all font-mono text-sm">{lines.join('\n')}</pre>
    </section>
  );
}
