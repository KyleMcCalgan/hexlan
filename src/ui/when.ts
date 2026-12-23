import { t } from '@/i18n';

const STEPS = [
  ['day', 86_400_000],
  ['hour', 3_600_000],
  ['minute', 60_000],
] as const;

/** How long ago something was, in words: "yesterday", "3 hours ago", "just now". */
export function agoText(then: number, now: number): string {
  const gone = Math.max(0, now - then);
  const step = STEPS.find(([, size]) => gone >= size);
  if (step === undefined) return t('resume.now');
  const format = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  return format.format(-Math.floor(gone / step[1]), step[0]);
}
