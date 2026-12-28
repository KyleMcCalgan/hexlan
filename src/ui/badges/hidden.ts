import type { BadgeId } from '@/badges';

/** Stands for a badge that only its owner may know (D-123). No id of the protocol: it never leaves this phone. */
export const A_SECRET = 'a-secret';
/** A badge as it is drawn and named here: itself, or a secret of somebody else. */
export type SeenId = BadgeId | typeof A_SECRET;

const ONLY_FOR_ITS_OWNER: ReadonlySet<BadgeId> = new Set<BadgeId>(['when-sheep-fly']);

/**
 * What a player may see of a badge that came from another phone. The id itself is replaced, so that no picture, name
 * or label further on can give it away. `othersBadges` in order.ts is the only way for such badges into the screens.
 */
export const seenByOthers = (id: BadgeId): SeenId => (ONLY_FOR_ITS_OWNER.has(id) ? A_SECRET : id);
