import { describe, expect, it } from 'vitest';
import { BRAND } from './brand';

describe('brand', () => {
  it('uses the codename until a final name is chosen (D-032)', () => {
    expect(BRAND.name).toBe('Hexlan');
    expect(BRAND.codename).toBe(true);
  });
});
