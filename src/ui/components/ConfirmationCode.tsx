import { t } from '@/i18n';

/** The short number both phones show, so the two people know they are pairing with each other. */
export function ConfirmationCode({ code }: { code: string }) {
  return (
    <div className="card-row p-3 text-center" data-testid="confirmation-code">
      <p className="font-extrabold">{t('pair.codeTitle')}</p>
      <p className="code-digits">{code}</p>
      <p className="text-sm text-ink-700">{t('pair.codeCheck')}</p>
    </div>
  );
}
