import { describe, expect, it } from 'vitest';
import { FALL_MS } from './drop';
import { FogLift, LIFT_MS } from './FogTile';

describe('the clouds over a tile that was just found', () => {
  it('stay until the piece has landed, then lift and are gone', () => {
    const lift = new FogLift([{ x: 1, z: 2, yaw: 0 }], 0.2, 1000);
    const [bank] = lift.group.children;
    let now = 1000;
    let highest = 0;
    let frames = 0;
    for (let going = true; going; frames += 1) {
      now += 16;
      going = lift.update(now);
      if (now < 1000 + FALL_MS) expect(bank?.position.y).toBe(0.2);
      expect(bank?.position.y).toBeGreaterThanOrEqual(highest);
      highest = bank?.position.y ?? 0;
    }
    expect(frames * 16).toBeGreaterThan(FALL_MS + LIFT_MS - 16);
    expect(frames * 16).toBeLessThan(FALL_MS + LIFT_MS + 32);
    expect(highest).toBeCloseTo(0.75);
  });

  it('are not swallowed by one slow frame', () => {
    const lift = new FogLift([{ x: 0, z: 0, yaw: 0 }], 0, 0);
    expect(lift.update(5000)).toBe(true);
    expect(lift.group.children[0]?.position.y).toBe(0);
  });
});
