import { MAP_LIMITS } from '@/session';

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** What somebody has typed, as it may be stored: one line without blanks at the ends. */
export const tidy = (text: string, max: number): string =>
  Array.from(text.replace(/\p{Cc}/gu, ' ').trim())
    .reduce((out, c) => (out.length + c.length > max ? out : out + c), '')
    .trim();

/** One tag more. The list as it was when there is nothing to add; "Big" is the same tag as "big". */
export function withTag(tags: readonly string[], text: string): readonly string[] {
  const tag = tidy(text, MAP_LIMITS.tagLength);
  if (tag === '' || tags.length >= MAP_LIMITS.maxTags || tags.some((x) => same(x, tag)))
    return tags;
  return [...tags, tag];
}

/** Every tag once, in this order. */
export const unique = (tags: readonly string[]): string[] =>
  tags.filter((tag, i) => tags.findIndex((x) => same(x, tag)) === i);
