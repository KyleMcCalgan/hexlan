import { describe, expect, it } from 'vitest';
import { wakeLockBroken } from './wake-lock';

const iPhone = (os: string) => `Mozilla/5.0 (iPhone; CPU iPhone OS ${os} like Mac OS X)`;

describe('wakeLockBroken', () => {
  it.each([
    [iPhone('17_6_1'), true, true],
    [iPhone('18_3'), true, true],
    [iPhone('18_4'), true, false],
    [iPhone('26_0'), true, false],
    ['Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X)', true, true],
    // In a Safari tab it works.
    [iPhone('17_6_1'), false, false],
    ['Mozilla/5.0 (Linux; Android 14)', true, false],
  ])('%s, installed %s: %s', (agent, installed, broken) => {
    expect(wakeLockBroken(agent, installed)).toBe(broken);
  });
});
