import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BADGE_GROUPS, BADGE_IDS, BADGE_RULES, GRADES, type BadgeId } from '../../src/badges';
import { MAX_SHOWN_BADGES } from '../../src/protocol';
import { badgesEn } from '../../src/i18n';
import {
  GROUPS,
  MOST_SHOWN,
  byGroup,
  isQuiet,
  othersBadges,
  ownBadges,
  rowsOf,
  spotsOf,
  withPick,
  withoutPick,
} from '../../src/ui/badges/order';
import { BadgeName, ShownBadgeArt } from '../../src/ui/badges/BadgeChoice';
import { BadgeArt, UnknownBadge, hasArt } from '../../src/ui/badges/art';
import { A_SECRET } from '../../src/ui/badges/hidden';
import { BadgeRow, SeatPins } from '../../src/ui/badges/parts';
import {
  b,
  badgeLabel,
  forMore,
  gradeName,
  nameOf,
  secretLine,
  takes,
} from '../../src/ui/badges/text';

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
    const own = Object.keys(badgesEn).filter((k) =>
      /^[a-z-]+\.(name|line|takes|more|secret)/.test(k),
    );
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

describe('a group of six', () => {
  it('stands as a pyramid, with nothing left over at the side', () => {
    expect(spotsOf(6).spots.map((s) => s.x)).toEqual([0, 1, 2, 0.5, 1.5, 1]);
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
    expect(ownBadges(badges, (id) => id !== 'from-the-future')).toEqual([badges[0]]);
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

describe('the pictures', () => {
  const art = (id: Parameters<typeof BadgeArt>[0]['id'], more: object = {}) =>
    renderToStaticMarkup(
      createElement(BadgeArt, { id, grade: 1, size: 130, label: null, still: true, ...more }),
    );

  it('are there for every badge, in every grade, large and small', () => {
    for (const id of BADGE_IDS) {
      expect(hasArt(id), id).toBe(true);
      for (const size of [36, 130]) {
        const all = GRADES.map((grade) => art(id, { grade, size }));
        expect(new Set(all).size, id).toBe(GRADES.length);
        for (const svg of all) expect(svg).not.toMatch(/NaN|undefined/);
      }
    }
  });

  it('show whoever flew the best run, the sheep if nobody says', () => {
    for (const grade of GRADES)
      for (const size of [36, 130]) {
        const by = (flyer?: string) => art('when-sheep-fly', { grade, size, flyer });
        expect(new Set([by('sheep'), by('gull'), by('robber')]).size).toBe(3);
        expect(by()).toBe(by('sheep'));
      }
  });

  it('give a hint for one secret and only a mark for the other', () => {
    const chart = (id: BadgeId) =>
      renderToStaticMarkup(
        createElement(UnknownBadge, { id, size: 130, secret: true, label: null }),
      );
    const [hint, mark] = [chart('when-sheep-fly'), chart('nobodys-island')];
    expect(hint).not.toBe(mark);
    // Three and four pips.
    expect(hint.match(/fill="#222"/g)).toHaveLength(7);
    expect(mark).not.toContain('fill="#222"');
  });

  it('have no style in their markup text, which the page does not allow', () => {
    for (const flyer of ['sheep', 'gull', 'robber'])
      expect(art('when-sheep-fly', { flyer, size: 36 })).not.toMatch(/<style|style="(?!-)/);
  });
});

describe('a badge that only its owner may know', () => {
  const wire = [
    { id: 'when-sheep-fly', grade: 3, count: 1 },
    { id: 'landslide', grade: 3, count: 2 },
  ];
  const pins = (mine: boolean) =>
    renderToStaticMarkup(
      createElement(SeatPins, {
        name: 'Ana',
        badges: wire,
        mine,
        open: false,
        onOpen: () => undefined,
        onClose: () => undefined,
      }),
    );

  it('loses its id on the way to somebody else, and nothing but the grade is left', () => {
    expect(othersBadges(wire, hasArt)).toEqual([{ id: A_SECRET, grade: 3, count: 1 }, wire[1]]);
    expect(othersBadges([{ id: 'when-sheep-fly', grade: 1, count: 99 }], hasArt)).toEqual([
      { id: A_SECRET, grade: 1, count: 1 },
    ]);
    expect(ownBadges(wire, hasArt)).toEqual(wire);
    // The stand-in is no badge that a phone could send.
    expect(othersBadges([{ id: A_SECRET, grade: 1, count: 1 }], hasArt)).toEqual([]);
  });

  it('is called a secret with its grade', () => {
    expect(nameOf(A_SECRET)).toBe('A secret');
    expect(badgeLabel(A_SECRET, 3, 1)).toBe('A secret, Gold');
    expect(badgeLabel('when-sheep-fly', 3, 1)).toBe('When Sheep Fly, Gold');
  });

  it('is named and drawn for its owner only', () => {
    expect(pins(true)).toContain('When Sheep Fly, Gold');
    expect(pins(false)).toContain('A secret, Gold; Landslide, Gold, 2 times');
    expect(pins(false)).not.toContain('Sheep Fly');
    const row = (mine: boolean) =>
      renderToStaticMarkup(
        createElement(BadgeRow, {
          badges: mine ? ownBadges(wire, hasArt) : othersBadges(wire, hasArt),
          mine,
        }),
      );
    expect(row(true)).toContain('When Sheep Fly');
    expect(row(false)).toContain('A secret');
    expect(row(false)).not.toContain('Sheep Fly');
  });

  it('stays a secret when it is shown during a game, also on the screen of its owner', () => {
    const badge = { id: 'when-sheep-fly', grade: 3, count: 1 };
    expect(renderToStaticMarkup(createElement(BadgeName, { id: badge.id }))).toBe('A secret');
    expect(renderToStaticMarkup(createElement(ShownBadgeArt, { badge }))).toBe(
      renderToStaticMarkup(
        createElement(BadgeArt, {
          id: A_SECRET,
          grade: 3,
          size: 92,
          label: null,
          still: true,
          bare: true,
        }),
      ),
    );
  });

  it('gives a hint before it is earned', () => {
    const line = (id: BadgeId) => {
      const rule = BADGE_RULES.find((r) => r.id === id);
      return rule === undefined ? '' : secretLine(rule);
    };
    expect(line('when-sheep-fly')).toBe('Seven opens more than one door.');
    expect(line('nobodys-island')).toBe('This one is not on any chart.');
  });
});
