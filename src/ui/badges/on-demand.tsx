import { Component, Suspense, lazy, useState, type ComponentType, type ReactNode } from 'react';
import type { GameView } from '@/engine';
import type { ShownBadge } from '@/protocol';
import type { GameSummary } from '@/session';
import { useBadgeStore } from '@/stores';

/**
 * The badges inside other screens. Their code and pictures are fetched when there is a badge to show; until then, and
 * when that fails, there is nothing to see and nothing in the way.
 */
function quietly<P extends object>(load: () => Promise<ComponentType<P>>): ComponentType<P> {
  return lazy<ComponentType<P>>(() =>
    load().then(
      (part): { default: ComponentType<P> } => ({ default: part }),
      (): { default: ComponentType<P> } => ({ default: () => null }),
    ),
  );
}

/** A fault in a badge costs the badge and never the game around it: without this, React takes the whole page away. */
class Harmless extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }
  override render(): ReactNode {
    return this.state.failed ? null : this.props.children;
  }
}

const Pins = quietly(() => import('./all').then((m) => m.SeatPins));
const InGame = quietly(() => import('./all').then((m) => m.GameBadges));

/** Up to three badges under a player's name in the lobby. */
export function SeatBadges({
  name,
  badges,
}: {
  name: string;
  badges: readonly ShownBadge[] | undefined;
}) {
  const [open, setOpen] = useState(false);
  if (badges === undefined || badges.length === 0) return null;
  return (
    <Harmless>
      {/* The room is kept, so that the lobby does not jump. */}
      <Suspense fallback={<span className="h-8" />}>
        <Pins
          name={name}
          badges={badges}
          open={open}
          onOpen={() => {
            setOpen(true);
          }}
          onClose={() => {
            setOpen(false);
          }}
        />
      </Suspense>
    </Harmless>
  );
}

/** What the game that has just ended brought this player, and the news of somebody else's best badge. */
export function EarnedBadges({ view, summary }: { view: GameView; summary: GameSummary }) {
  const { gameId } = summary.record;
  const any = useBadgeStore(
    (s) => s.news !== null || (s.latest?.gameId === gameId && s.latest.earned.length > 0),
  );
  if (!any) return null;
  return (
    <Harmless>
      <Suspense fallback={null}>
        <InGame view={view} gameId={gameId} />
      </Suspense>
    </Harmless>
  );
}
