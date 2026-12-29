import type { BadgeRule, BadgeState, Grade, TableSize } from '@/badges';
import { badgesEn, fill, hasBadgeText, t, type BadgeKey } from '@/i18n';
import { A_SECRET, type SeenId } from './hidden';

type Params = Record<string, string | number>;

/** A text of the badges with its markers filled in. */
export function b(key: BadgeKey, params: Params = {}): string {
  return fill(badgesEn[key], params);
}

const list = new Intl.ListFormat('en-GB', { type: 'conjunction' });
export const listText = (parts: Iterable<string>): string => list.format(parts);

export const nameOf = (id: SeenId): string => b(id === A_SECRET ? 'secret' : `${id}.name`);
/** The line of a secret that is not earned: a hint, if it has one. */
export function secretLine(rule: BadgeRule): string {
  const own = `${rule.id}.secret`;
  return b(hasBadgeText(own) ? own : 'secretLine');
}
export const gradeName = (grade: Grade): string => b(`grade.${grade}`);

/** What a screen reader says for a badge: its name, the grade and how often. */
export function badgeLabel(id: SeenId, grade: Grade | null, count: number): string {
  const name = nameOf(id);
  if (grade === null) return b('labelNone', { name });
  return count > 1
    ? b('labelTimes', { name, grade: gradeName(grade), n: count })
    : b('label', { name, grade: gradeName(grade) });
}

/** What a grade takes, in words; null where there is no such grade. The most exact text that exists is used. */
export function takes(rule: BadgeRule, grade: Grade, size: TableSize): string | null {
  const bar = rule.bars[size][grade - 1] ?? null;
  if (bar === null) return null;
  const key = [
    `${rule.id}.takes.${size}.${String(grade)}`,
    `${rule.id}.takes.${String(grade)}`,
    ...(bar === 1 ? [`${rule.id}.takes.one`] : []),
    `${rule.id}.takes`,
  ].find(hasBadgeText);
  return key === undefined ? null : b(key, { n: bar, strong: t('computer.sharp') });
}

/** The bars of a game for three or four, in one short line; null where they are the same as for two. */
export function forMore(rule: BadgeRule): string | null {
  const own = `${rule.id}.more`;
  if (hasBadgeText(own)) return b('more', { list: b(own) });
  const { two, more } = rule.bars;
  if (two.every((bar, i) => bar === more[i])) return null;
  return b('more', { list: listText(more.filter((bar) => bar !== null).map(String)) });
}

/** How often the badge was earned, for one that can be earned again. */
export function timesText(rule: BadgeRule | undefined, state: BadgeState): string | null {
  if (state.grade === null || (rule !== undefined && rule.kind !== 'game')) return null;
  return state.count > 1 ? b('times', { n: state.count }) : b('once');
}
