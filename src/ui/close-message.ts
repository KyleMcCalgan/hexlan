import { t } from '@/i18n';
import type { CloseReason } from '@/session';

/** The sentence that says why a session ended. */
export function closeMessage(reason: CloseReason): string {
  switch (reason.kind) {
    case 'rejected':
      if (reason.code === 'VERSION_MISMATCH' || reason.code === 'RULES_MISMATCH')
        return t('closed.version');
      if (reason.code === 'SESSION_MISMATCH') return t('resume.otherGame');
      if (reason.code === 'BAD_TOKEN') return t('resume.otherSeat');
      return t('closed.rejected', { reason: reason.code });
    case 'bad_pairing':
      return t('closed.bad_pairing', { reason: reason.detail });
    default:
      return t(`closed.${reason.kind}`);
  }
}
