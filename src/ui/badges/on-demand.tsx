import { Suspense, useState } from 'react';
import type { GameView } from '@/engine';
import type { Grade } from '@/badges';
import type { ShownBadge } from '@/protocol';
import type { Emote, GameSummary } from '@/session';
import { useBadgeStore, type Flyer } from '@/stores';
import { Harmless, quietly } from '../components/quietly';

// The badges inside other screens. Their code and pictures are fetched when there is a badge to show; until then, and
// when that fails, there is nothing to see and nothing in the way.
const Pins = quietly(() => import('./all').then((m) => m.SeatPins));
const InGame = quietly(() => import('./all').then((m) => m.GameBadges));
const Choice = quietly(() => import('./all').then((m) => m.BadgeChoice));
const Shown = quietly(() => import('./all').then((m) => m.ShownBadgeArt));
const Name = quietly(() => import('./all').then((m) => m.BadgeName));
const Reveal = quietly(() => import('./all').then((m) => m.BadgeReveal));

/** Up to three badges under a player's name in the lobby. */
export function SeatBadges({
  name,
  badges,
  mine,
}: {
  name: string;
  badges: readonly ShownBadge[] | undefined;
  /** The name is this player's own. */
  mine: boolean;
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
          mine={mine}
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

/** This player's badges, to show one to the others during a game (D-117). */
export function BadgeChoice(props: { onBack: () => void; onSend: (emote: Emote) => void }) {
  return (
    <Harmless>
      <Suspense fallback={<div className="min-h-40" />}>
        <Choice {...props} />
      </Suspense>
    </Harmless>
  );
}

/** A badge that somebody shows during a game. */
export function ShownBadgeArt({ badge }: { badge: ShownBadge }) {
  return (
    <Harmless>
      {/* The room is kept, so that the name below it does not jump. */}
      <Suspense fallback={<span className="block h-24" />}>
        <Shown badge={badge} />
      </Suspense>
    </Harmless>
  );
}
export function BadgeName({ id }: { id: string }) {
  return (
    <Harmless>
      <Suspense fallback={null}>
        <Name id={id} />
      </Suspense>
    </Harmless>
  );
}

/** The badge of the hidden game, where a run has just earned it: 104 px wide, dropping in. */
export function FlightBadge({ grade, flyer }: { grade: Grade; flyer: Flyer }) {
  return (
    <Harmless>
      {/* The room is kept, so that the card around it does not jump. */}
      <Suspense fallback={<span className="block h-[109px] w-[104px]" />}>
        <Reveal id="when-sheep-fly" grade={grade} count={1} size={104} label={null} flyer={flyer} />
      </Suspense>
    </Harmless>
  );
}
