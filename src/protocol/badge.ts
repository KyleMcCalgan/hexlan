import { z } from 'zod';

/**
 * A badge as one phone tells another about it (D-111): which, how good and how often. The id is an open word, so that
 * an app that does not know a badge yet passes it on and leaves it out of its pictures. Badges are for show: nobody
 * checks whether they were earned, and nothing in the game depends on them.
 */
export const MAX_SHOWN_BADGES = 3;

export const shownBadgeSchema = z.strictObject({
  id: z.string().regex(/^[a-z][a-z0-9-]{1,31}$/),
  /** 1 Timber, 2 Stone, 3 Gold, 4 Starlight. */
  grade: z.number().int().min(1).max(4),
  count: z.number().int().min(1).max(9_999),
});
export type ShownBadge = z.infer<typeof shownBadgeSchema>;

export const shownBadgesSchema = z.array(shownBadgeSchema).max(MAX_SHOWN_BADGES);
