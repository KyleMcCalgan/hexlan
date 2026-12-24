import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DEV_CARD_TYPES } from '../../src/engine/ids';
import { cardPicture } from '../../src/ui/cards/pictures';

const NAMES = [...DEV_CARD_TYPES, 'back', 'frame-small', 'frame-large'] as const;
const folder = 'src/ui/cards/pictures';

describe('the pictures of the development cards', () => {
  it('has one for every face, the back and both frames, and no others', () => {
    expect(readdirSync(folder).sort()).toEqual(NAMES.map((n) => `${n}.webp`).sort());
    const urls = NAMES.map(cardPicture);
    expect(new Set(urls).size).toBe(NAMES.length);
    for (const url of urls) expect(url).toMatch(/\.webp/);
  });

  it('is never part of the code, and stays within what was agreed', () => {
    for (const name of NAMES) expect(cardPicture(name)).not.toMatch(/^data:/);
    const total = NAMES.reduce((n, name) => n + readFileSync(`${folder}/${name}.webp`).length, 0);
    expect(total).toBeLessThan(500 * 1024);
  });
});
