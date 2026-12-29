import type * as Badges from '../badges';
import type { BadgeState, Earned } from '../badges';
import type { ShownBadge } from '../protocol';
import { computerLevel } from '../session';
import { useBadgeStore } from './badge-store';
import { useFlightStore } from './flight-store';
import { useHistoryStore } from './history-store';
import { useProfileStore } from './profile-store';
import { useSessionStore } from './session-store';

/** The rules, fetched after the start so that the app opens without them (ADR-013). */
type BadgeModule = typeof Badges;

const MAX_SHOWN = 3;
const MAX_COUNT = 9_999;
/** The grade that everybody at the table hears about. */
const STARLIGHT = 4;

function toShow(b: BadgeState | Earned): ShownBadge[] {
  return b.grade === null
    ? []
    : [{ id: b.id, grade: b.grade, count: Math.min(MAX_COUNT, Math.max(1, b.count)) }];
}

/**
 * Keeps this player's badges in step with the finished games (D-111): counts them again whenever a game, the player
 * id or the best flight changes, says what a game that has just ended brought, and tells the lobby what to show. When
 * the rules cannot be fetched there are no badges, and everything else goes on.
 */
export async function connectBadges(load: () => Promise<BadgeModule>): Promise<void> {
  let module: BadgeModule;
  try {
    module = await load();
  } catch {
    return;
  }
  const { BADGE_RULES, earnedIn, hardest, shelfOf } = module;

  const show = () => {
    const { shelf, picks, shown: before } = useBadgeStore.getState();
    if (shelf === null) return;
    const chosen =
      picks === null
        ? hardest(shelf, MAX_SHOWN)
        : picks.flatMap((id) => shelf.find((b) => b.id === id) ?? []);
    const shown = chosen.flatMap(toShow).slice(0, MAX_SHOWN);
    if (JSON.stringify(shown) === JSON.stringify(before)) return;
    useBadgeStore.setState({ shown });
    const { session } = useSessionStore.getState();
    if (session?.status.get() === 'lobby') void session.setProfile({ badges: shown });
  };

  const count = () => {
    const { playerId } = useProfileStore.getState();
    const { games, durable } = useHistoryStore.getState();
    if (playerId === null || durable === null) return;
    const { best } = useFlightStore.getState();
    useBadgeStore.setState({ shelf: shelfOf(games, playerId, computerLevel, best) });
    show();
  };

  const finished = () => {
    const { session } = useSessionStore.getState();
    const { playerId } = useProfileStore.getState();
    const record = session?.summary.get()?.record;
    if (session === null || record === undefined || playerId === null) return;
    if (useBadgeStore.getState().latest?.gameId === record.gameId) return;
    const { games } = useHistoryStore.getState();
    const all = games.some((g) => g.gameId === record.gameId) ? games : [...games, record];
    const earned = earnedIn(all, record.gameId, playerId, computerLevel);
    useBadgeStore.setState({ latest: { gameId: record.gameId, earned } });
    const best = earned.find((e) => e.grade === STARLIGHT);
    const [badge] = best === undefined ? [] : toShow(best);
    // The host's session has its totals a moment before it says that the game is over.
    if (badge !== undefined)
      void Promise.resolve().then(() => {
        session.tellBadge(badge);
      });
  };

  const follow = () => {
    const { session } = useSessionStore.getState();
    useBadgeStore.setState({ news: null });
    if (session === null) return;
    session.summary.subscribe((summary) => {
      if (summary !== null) finished();
    });
    session.badgeNews.subscribe((news) => {
      if (news !== null && useSessionStore.getState().session === session)
        useBadgeStore.setState({ news });
    });
    // A lobby that was opened before the badges were counted.
    session.lobby.subscribe((lobby) => {
      const { shown } = useBadgeStore.getState();
      const mine = lobby?.seats.find((s) => s.seat === session.mySeat.get());
      if (mine !== undefined && mine.badges === undefined && shown.length > 0)
        if (session.status.get() === 'lobby') void session.setProfile({ badges: [...shown] });
    });
  };

  useBadgeStore.setState({ rules: BADGE_RULES });
  useHistoryStore.subscribe((now, before) => {
    if (now.games !== before.games || now.durable !== before.durable) count();
  });
  useProfileStore.subscribe((now, before) => {
    if (now.playerId !== before.playerId) count();
  });
  useFlightStore.subscribe((now, before) => {
    if (now.best !== before.best) count();
  });
  useBadgeStore.subscribe((now, before) => {
    if (now.picks !== before.picks) show();
  });
  useSessionStore.subscribe((now, before) => {
    if (now.session !== before.session) follow();
  });
  count();
  follow();
}
