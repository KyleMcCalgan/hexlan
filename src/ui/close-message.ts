import { t } from '@/i18n';
import type { CloseReason } from '@/session';

/** The sentence that says why a session ended. */
export function closeMessage(reason: CloseReason): string {
  switch (reason.kind) {
    case 'rejected':
      return t('closed.rejected', { reason: reason.code });
    case 'bad_pairing':
      return t('closed.bad_pairing', { reason: reason.detail });
    default:
      return t(`closed.${reason.kind}`);
  }
}
