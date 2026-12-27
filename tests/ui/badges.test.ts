import { describe, expect, it } from 'vitest';
import { BADGE_GROUPS, BADGE_IDS, BADGE_RULES, GRADES, type BadgeId } from '../../src/badges';
import { MAX_SHOWN_BADGES } from '../../src/protocol';
import { badgesEn } from '../../src/i18n';
import {
  GROUPS,
  MOST_SHOWN,
  byGroup,
  isQuiet,
  known,
  rowsOf,
  spotsOf,
  withPick,
  withoutPick,
} from '../../src/ui/badges/order';
import { b, badgeLabel, forMore, gradeName, nameOf, takes } from '../../src/ui/badges/text';

const OPEN = /\{\w+\}/;

describe('the texts of the badges', () => {
  it.each([...BADGE_RULES])('$id has a name, a line and what each of its grades takes', (rule) => {
    expect(nameOf(rule.id)).not.toBe('');
    expect(b(`${rule.id}.line`)).not.toMatch(OPEN);
    for (const size of ['two', 'more'] as const)
      for (const grade of GRADES) {
        const bar = rule.bars[size][grade - 1];
        const text = takes(rule, grade, size);
        if (bar === null || bar === undefined) {
          expect(text).toBeNull();
          continue;
        }
        expect(text, `${size} ${String(grade)}`).toMatch(/\S/);
        expect(text).not.toMatch(OPEN);
        // A bar above 1 stands in the sentence as a number; a step of the City Planner is not a number.
        if (bar > 1 && rule.id !== 'city-planner' && rule.id !== 'landslide')
          expect(text).toMatch(new RegExp(`\\b${String(bar)}\\b`));
      }
  });

  it('has no text for a badge that does not exist, and no empty one', () => {
    const own = Object.keys(badgesEn).filter((k) => /^[a-z-]+\.(name|line|takes|more)/.test(k));
    for (const key of own) expect(BADGE_IDS).toContain(key.split('.')[0]);
    for (const [key, text] of Object.entries(badgesEn)) expect(text.trim(), key).not.toBe('');
  });

  it('gives different sentences to different grades', () => {
    for (const rule of BADGE_RULES) {
      const all = GRADES.map((g) => takes(rule, g, 'two')).filter((x) => x !== null);
      expect(new Set(all).size, rule.id).toBe(all.length);
    }
  });

  it('mentions the bars for three or four only where they differ', () => {
    const rule = (id: BadgeId) => {
      const found = BADGE_RULES.find((r) => r.id === id);
      if (found === undefined) throw new Error(id);
      return found;
    };
    expect(forMore(rule('king-of-the-hill'))).toBeNull();
    expect(forMore(rule('lucky-seven'))).toBe('With three or four players: 4, 5, 7 and 9');
    expect(forMore(rule('no-takers'))).toBe('With three or four players: 2, 4 and 6');
    expect(forMore(rule('city-planner'))).toMatch(/settlements/);
  });

  it('says the grade in a word', () => {
    expect(GRADES.map(gradeName)).toEqual(['Timber', 'Stone', 'Gold', 'Starlight']);
    expect(badgeLabel('landslide', null, 0)).toBe('Landslide, not earned yet');
    expect(badgeLabel('landslide', 3, 1)).toBe('Landslide, Gold');
    expect(badgeLabel('landslide', 3, 4)).toBe('Landslide, Gold, 4 times');
  });
});

describe('the island', () => {
  it('has every badge once, in the groups of the rules', () => {
    expect(GROUPS).toEqual(BADGE_GROUPS);
    const ids = byGroup(BADGE_RULES).flatMap((g) => g.rules.map((r) => r.id));
    expect([...ids].sort()).toEqual([...BADGE_IDS].sort());
  });

  it('joins the tiles, at most three in a row', () => {
    for (let n = 0; n <= 20; n += 1) {
      const rows = rowsOf(n);
      expect(rows.reduce((sum, r) => sum + r, 0)).toBe(n);
      expect(Math.max(0, ...rows)).toBeLessThanOrEqual(3);
      const { spots, width, height } = spotsOf(n);
      expect(spots).toHaveLength(n);
      expect(width).toBeLessThanOrEqual(3);
      expect(height).toBe(rows.length);
      // Each tile below the first row leans on one above it.
      for (const s of spots)
        if (s.y > 0)
          expect(spots.some((o) => o.y === s.y - 1 && Math.abs(o.x - s.x) === 0.5)).toBe(true);
    }
  });
});

describe('the badges beside a name', () => {
  const [a, c, d, e] = ['landslide', 'mine-now', 'on-a-roll', 'no-takers'] as const;
  it('shows as many as the protocol sends', () => {
    expect(MOST_SHOWN).toBe(MAX_SHOWN_BADGES);
  });
  it('lets a fourth pick take the place of the oldest', () => {
    expect(withPick([a], [a], c)).toEqual([a, c]);
    expect(withPick([a, c, d], [a, c, d], e)).toEqual([c, d, e]);
    expect(withPick([a, c], [a, c], a)).toEqual([c, a]);
  });
  it('starts from the hardest three and gives up the easiest of them', () => {
    expect(withPick(null, [a, c, d], e)).toEqual([a, c, e]);
    expect(withPick(null, [], e)).toEqual([e]);
  });
  it('takes one away, also from the ones chosen by the app', () => {
    expect(withoutPick([a, c], [a, c], a)).toEqual([c]);
    expect(withoutPick(null, [a, c, d], c)).toEqual([a, d]);
  });
  it('leaves out what this app does not know', () => {
    const badges = [
      { id: a, grade: 2, count: 1 },
      { id: 'from-the-future', grade: 2, count: 1 },
      { id: c, grade: 5, count: 1 },
    ];
    expect(known(badges, (id) => id !== 'from-the-future')).toEqual([badges[0]]);
  });
});

describe('after a game', () => {
  it('is quiet only about Timber that was there before', () => {
    const again = { id: 'four-sheep', grade: 1, count: 3, how: 'again' } as const;
    expect(isQuiet([again, again])).toBe(true);
    expect(isQuiet([{ ...again, how: 'new' }])).toBe(false);
    expect(isQuiet([again, { ...again, grade: 2 }])).toBe(false);
  });
});
