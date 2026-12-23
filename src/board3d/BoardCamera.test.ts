import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { ScreenRect } from './framing';

// The camera listens to a page element; a plain event target is enough here.
vi.stubGlobal('window', new EventTarget());
const { BoardCamera } = await import('./BoardCamera');

const UPRIGHT = { width: 390, height: 844 };
const SIDEWAYS = { width: 844, height: 390 };

function surface(size: { width: number; height: number }) {
  const el = new EventTarget() as unknown as HTMLElement;
  Object.assign(el, {
    style: {},
    clientWidth: size.width,
    clientHeight: size.height,
    getRootNode: () => new EventTarget(),
    ownerDocument: new EventTarget(),
  });
  return el;
}

/** Points all over a rectangle of land. */
function land(halfX: number, halfZ: number): THREE.Vector3[] {
  const points: THREE.Vector3[] = [];
  for (let x = -halfX; x <= halfX; x += 0.5)
    for (let z = -halfZ; z <= halfZ; z += 0.5) points.push(new THREE.Vector3(x, 0.3, z));
  return points;
}

function cameraFor(size: { width: number; height: number }, halfX: number, halfZ: number) {
  const camera = new BoardCamera(surface(size));
  camera.setExtent({ x: 0, z: 0, radius: Math.hypot(halfX, halfZ) });
  return camera;
}

const SHEET: ScreenRect = { left: 0, top: 500, right: 390, bottom: 844 };

describe('the default view on an upright screen', () => {
  it('keeps the whole board above the sheet, however little room is left', () => {
    for (const top of [700, 500, 330, 280]) {
      const camera = cameraFor(UPRIGHT, 5, 4);
      camera.frame(land(5, 4), 390, 844, [{ ...SHEET, top }]);
      for (const p of land(5, 4)) {
        const at = camera.project(p.x, p.y, p.z, 390, 844);
        expect(at.y).toBeLessThan(top);
        expect(at.x).toBeGreaterThan(0);
        expect(at.x).toBeLessThan(390);
      }
    }
  });

  it('turns a long drawn map a quarter, and keeps it turned when a sheet opens', () => {
    const camera = cameraFor(UPRIGHT, 12, 2);
    camera.mayTurn = true;
    camera.frame(land(12, 2), 390, 844, []);
    expect(camera.yaw).toBeCloseTo(Math.PI / 2);
    camera.frame(land(12, 2), 390, 844, [{ ...SHEET, top: 300 }]);
    expect(camera.yaw).toBeCloseTo(Math.PI / 2);
  });

  it('never turns the standard island, a compact map, or a board held sideways', () => {
    const standard = cameraFor(UPRIGHT, 12, 2);
    standard.frame(land(12, 2), 390, 844, []);
    expect(standard.yaw).toBe(0);
    const compact = cameraFor(UPRIGHT, 5, 4.5);
    compact.mayTurn = true;
    compact.frame(land(5, 4.5), 390, 844, []);
    expect(compact.yaw).toBe(0);
    const sideways = cameraFor(SIDEWAYS, 12, 2);
    sideways.mayTurn = true;
    sideways.frame(land(12, 2), 844, 390, []);
    expect(sideways.yaw).toBe(0);
  });
});

describe('a view the person chose', () => {
  it('keeps its middle and the size of the tiles when the phone is turned, and comes back the same', () => {
    const camera = cameraFor(UPRIGHT, 5, 4);
    camera.frame(land(5, 4), 390, 844, []);
    camera.flyTo({ x: 2, z: -1 }, 40, { x: 195, y: 422 }, 390, 844, false);
    expect(camera.moved).toBe(true);
    const seen = ({ width, height }: typeof UPRIGHT) => ({
      ...camera.project(2, 0.5, -1, width, height),
      unit: camera.unit(0.5, height),
    });
    const before = seen(UPRIGHT);
    expect(before.unit).toBeCloseTo(40, 0);
    camera.resize(844, 390);
    const turned = seen(SIDEWAYS);
    expect(turned.unit).toBeCloseTo(before.unit, 0);
    expect(turned.x).toBeCloseTo(422, 0);
    expect(turned.y).toBeCloseTo(195, 0);
    camera.resize(390, 844);
    const back = seen(UPRIGHT);
    expect(back.unit).toBeCloseTo(before.unit, 0);
    expect(back.x).toBeCloseTo(before.x, 0);
    expect(back.y).toBeCloseTo(before.y, 0);
  });
});
