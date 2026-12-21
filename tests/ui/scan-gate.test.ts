import { describe, expect, it } from 'vitest';
import { STABLE_READS, isStable, nextSeen, type ScanSeen } from '../../src/ui/components/scan-gate';

describe('scan gate: a code is trusted only after steady repeated reads', () => {
  it('counts consecutive identical reads and trusts the code at the threshold', () => {
    let seen: ScanSeen | null = null;
    const states: boolean[] = [];
    for (let i = 0; i < STABLE_READS; i += 1) {
      seen = nextSeen(seen, 'CODE-A');
      states.push(isStable(seen));
    }
    expect(states).toEqual([false, false, true]);
    expect(seen).toEqual({ text: 'CODE-A', count: STABLE_READS });
  });

  it('starts over when the text changes, so a misread or a passing code never gets through', () => {
    let seen: ScanSeen | null = null;
    seen = nextSeen(seen, 'CODE-A');
    seen = nextSeen(seen, 'CODE-A');
    seen = nextSeen(seen, 'CODE-B'); // a misread frame
    expect(seen).toEqual({ text: 'CODE-B', count: 1 });
    expect(isStable(seen)).toBe(false);
    seen = nextSeen(seen, 'CODE-A');
    expect(seen.count).toBe(1);
  });

  it('needs more than one read', () => {
    expect(STABLE_READS).toBeGreaterThanOrEqual(2);
    expect(isStable(nextSeen(null, 'X'))).toBe(false);
  });
});
