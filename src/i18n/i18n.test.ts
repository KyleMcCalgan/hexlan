import { describe, expect, it } from 'vitest';
import { en } from './en';
import { t } from './index';

describe('i18n', () => {
  it('returns the catalogue string', () => {
    expect(t('offline.ready')).toBe('Ready to play offline');
  });
  it('has no empty strings', () => {
    for (const [key, value] of Object.entries(en)) {
      expect(value.trim(), key).not.toBe('');
    }
  });
});
