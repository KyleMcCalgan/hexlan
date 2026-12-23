import { describe, expect, it } from 'vitest';
import { BACKDROP, SAND as BOARD_SAND, SEA, TERRAIN_COLOUR } from '../../src/board3d/palette';
import { PAINT_LIMIT, isPaintFree, paintDistance } from '../../src/protocol';
import { blockedRuns, COLUMNS, ROWS } from '../../src/ui/lobby/blocked';
import { hexToHsv, hsvToHex } from '../../src/ui/lobby/colour';
import { isHardToSee, LAND, SAND, WATER } from '../../src/ui/lobby/ground';
import { paintName } from '../../src/ui/lobby/paint-name';
import { SWATCHES } from '../../src/ui/lobby/swatches';

const hex = (n: number): string => `#${n.toString(16).padStart(6, '0')}`;

describe('ready-made colours', () => {
  it('are twelve', () => {
    expect(SWATCHES).toHaveLength(12);
  });

  it('are all at least the limit apart', () => {
    for (const [i, a] of SWATCHES.entries())
      for (const b of SWATCHES.slice(i + 1))
        expect(paintDistance(a.paint, b.paint), `${a.name} ${b.name}`).toBeGreaterThanOrEqual(
          PAINT_LIMIT,
        );
  });

  it('are none of them hard to see on the land or the sea', () => {
    expect(SWATCHES.filter((s) => isHardToSee(s.paint))).toEqual([]);
  });
});

describe('ground colours', () => {
  it('match the board', () => {
    for (const [terrain, colour] of Object.entries(LAND))
      expect(colour).toBe(hex(TERRAIN_COLOUR[terrain as keyof typeof LAND].top));
    expect(WATER).toEqual({
      shallow: hex(SEA.shallow),
      deep: hex(SEA.deep),
      horizon: hex(SEA.horizon),
      backdrop: hex(BACKDROP),
    });
    expect(SAND).toBe(hex(BOARD_SAND));
  });

  it('warn for a colour like the ground', () => {
    expect(isHardToSee(LAND.fleece)).toBe(true);
    expect(isHardToSee(WATER.deep)).toBe(true);
  });
});

describe('colour names', () => {
  it('gives a ready-made colour its name', () => {
    expect(paintName('#168b72')).toBe('Teal');
    expect(paintName('#f1ede0')).toBe('White');
  });

  it('gives any other the nearest one', () => {
    expect(paintName('#188d74')).toBe('close to Teal');
    expect(paintName('#000000')).toBe('close to Black');
  });
});

describe('HSV', () => {
  it('knows the corners', () => {
    expect(hsvToHex({ h: 0, s: 1, v: 1 })).toBe('#ff0000');
    expect(hsvToHex({ h: 120, s: 1, v: 1 })).toBe('#00ff00');
    expect(hsvToHex({ h: 240, s: 1, v: 1 })).toBe('#0000ff');
    expect(hsvToHex({ h: 360, s: 1, v: 1 })).toBe('#ff0000');
    expect(hsvToHex({ h: 77, s: 0, v: 1 })).toBe('#ffffff');
    expect(hsvToHex({ h: 77, s: 1, v: 0 })).toBe('#000000');
  });

  it('gives back the same hex', () => {
    for (let n = 0; n < 0x1000000; n += 4099) {
      const paint = hex(n);
      expect(hsvToHex(hexToHsv(paint))).toBe(paint);
    }
  });
});

describe('crossed-out parts', () => {
  const taken = ['#2f62d8'];

  it('is nothing when nobody else has a colour', () => {
    expect(blockedRuns(220, [])).toEqual([]);
  });

  it('covers exactly the cells too close to somebody', () => {
    const blocked = new Set(
      blockedRuns(220, taken).flatMap((r) =>
        Array.from({ length: r.length }, (_, i) => `${r.row} ${r.from + i}`),
      ),
    );
    expect(blocked.size).toBeGreaterThan(0);
    for (let row = 0; row < ROWS; row += 1)
      for (let column = 0; column < COLUMNS; column += 1) {
        const paint = hsvToHex({ h: 220, s: (column + 0.5) / COLUMNS, v: 1 - (row + 0.5) / ROWS });
        expect(blocked.has(`${row} ${column}`)).toBe(!isPaintFree(paint, taken));
      }
  });
});
