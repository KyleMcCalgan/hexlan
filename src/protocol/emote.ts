import { z } from 'zod';
import { shownBadgeSchema } from './badge';

/**
 * What a player can show the others for a moment (D-117): one of our own emotes, or a badge from their shelf. The
 * host passes it on and keeps nothing. See docs/06-application-features/emotes.md.
 */
export const EMOTE_IDS = [
  'cloud',
  'chest',
  'goat',
  'kettle',
  'crab',
  'coconut',
  'tortoise',
] as const;
export type EmoteId = (typeof EMOTE_IDS)[number];

/** The shortest time between two of one player. */
export const EMOTE_GAP_MS = 5_000;
/** What the host allows less, since two messages do not take equally long on their way. */
export const EMOTE_GAP_SLACK_MS = 500;

export const emoteSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('emote'), id: z.enum(EMOTE_IDS) }),
  z.strictObject({ kind: z.literal('badge'), badge: shownBadgeSchema }),
]);
export type Emote = z.infer<typeof emoteSchema>;
