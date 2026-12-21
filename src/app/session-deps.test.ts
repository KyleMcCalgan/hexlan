import { describe, expect, it } from 'vitest';
import { secretIdSchema, seedSchema } from '../engine';
import { createSessionDeps } from './session-deps';

describe('createSessionDeps', () => {
  const deps = createSessionDeps('1.2.3');

  it('makes ids and seeds that pass the engine schemas, and no two alike', () => {
    const ids = new Set<string>();
    for (let i = 0; i < 50; i += 1) {
      const id = deps.randomSecretId();
      expect(secretIdSchema.safeParse(id).success).toBe(true);
      expect(id).toHaveLength(22);
      ids.add(id);
      expect(seedSchema.safeParse(deps.randomSeed()).success).toBe(true);
    }
    expect(ids.size).toBe(50);
  });

  it('makes 32-bit unsigned random numbers and a monotonic clock', () => {
    for (let i = 0; i < 20; i += 1) {
      const n = deps.random32();
      expect(Number.isInteger(n)).toBe(true);
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThan(2 ** 32);
    }
    const a = deps.now();
    expect(deps.now()).toBeGreaterThanOrEqual(a);
  });

  it('passes the app version through', () => {
    expect(deps.appVersion).toBe('1.2.3');
  });
});
