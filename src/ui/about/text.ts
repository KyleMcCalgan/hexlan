import { aboutEn, fill, type AboutKey } from '@/i18n';

/** A text of this page. `{name}` markers take `params`. */
export function a(key: AboutKey, params: Record<string, string | number> = {}): string {
  return fill(aboutEn[key], params);
}

/** The day of a release, the same on every phone wherever it is. */
export function dayText(date: string): string {
  return new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'UTC' }).format(
    new Date(date),
  );
}
