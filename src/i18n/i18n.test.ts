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

describe('i18n parameters', () => {
  it('fills named markers and leaves unknown ones visible', () => {
    expect(t('lobby.rulesSummary', { players: 3, target: 10 })).toBe('3 players, 10 points to win');
    expect(t('pair.codeIs', { code: '42' })).toContain('42');
    expect(t('blocker.WAITING_READY', {})).toContain('{seat}');
  });
});
