import { create } from 'zustand';
import type { BadgeId, BadgeRule, Earned, Shelf } from '../badges';
import type { SecretId, SeatId } from '../engine';
import type { ShownBadge } from '../protocol';

export interface BadgeState {
  /** What every badge asks for. Null until the rules are loaded, moments after the start. */
  rules: readonly BadgeRule[] | null;
  /** This player's badges, counted from the finished games. Null until those and the rules are there. */
  shelf: Shelf | null;
  /** The badges the player has chosen to show, up to three. Null: the hardest three. */
  picks: readonly BadgeId[] | null;
  /** What stands under this player's name in the lobby. */
  shown: readonly ShownBadge[];
  /** What the game that has just ended brought, the best first. Compare `gameId` with the summary's record. */
  latest: { gameId: SecretId; earned: readonly Earned[] } | null;
  /** Another player has just earned a Starlight badge in the game that ended. */
  news: { seat: SeatId; badge: ShownBadge } | null;
  setPicks: (picks: readonly BadgeId[] | null) => void;
  clearNews: () => void;
}

/** This player's badges (D-111). They are never stored: a corrected game corrects them. */
export const useBadgeStore = create<BadgeState>((set) => ({
  rules: null,
  shelf: null,
  picks: null,
  shown: [],
  latest: null,
  news: null,
  setPicks: (picks) => {
    set({ picks });
  },
  clearNews: () => {
    set({ news: null });
  },
}));
