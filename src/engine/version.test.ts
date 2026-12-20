import { describe, expect, it } from 'vitest';
import { RULES_VERSION } from './version';

describe('RULES_VERSION', () => {
  it('is a positive integer', () => {
    expect(Number.isInteger(RULES_VERSION)).toBe(true);
    expect(RULES_VERSION).toBeGreaterThan(0);
  });
});
