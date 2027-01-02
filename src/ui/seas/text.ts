import { fill, seasEn, type SeasKey } from '@/i18n';

/** The texts of the Seas rules. Only parts that are loaded on demand may use them. */
export const s = (key: SeasKey, params: Record<string, string | number> = {}): string =>
  fill(seasEn[key], params);
