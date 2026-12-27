import { fill, summaryEn, type SummaryKey } from '@/i18n';

/** A text of the summary's own catalogue with its markers filled in. */
export function st(key: SummaryKey, params: Record<string, string | number> = {}): string {
  return fill(summaryEn[key], params);
}
