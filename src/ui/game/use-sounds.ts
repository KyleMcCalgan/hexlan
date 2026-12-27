import { useEffect, useRef } from 'react';
import type { GameEvent, GameView } from '@/engine';
import { useSoundStore } from '@/stores';
import type { Show } from './show';
import { justBegun, soundsFor } from './sounds';

/** Plays what happens in the game. Events that were there when the screen opened are not played. */
export function useSounds(
  events: readonly GameEvent[],
  view: GameView | null,
  show: Show | null,
  landed: number,
): void {
  const play = useSoundStore((s) => s.play);
  const heard = useRef<number | null>(null);
  useEffect(() => {
    const newest = events.at(-1)?.version ?? 0;
    const from = heard.current;
    heard.current = newest;
    if (from === null || view === null || newest <= from) return;
    for (const cue of soundsFor(
      events.filter((e) => e.version > from),
      view,
    ))
      play(cue.name, cue.at);
  }, [events, view, play]);

  // The board appears, also when the same screen goes on with another game. Resumed games have pieces already.
  const begun = view !== null && justBegun(view);
  useEffect(() => {
    if (begun) play('start');
  }, [begun, play]);

  // Cards make their sound when the first of them arrives, also when the player has skipped the dice.
  const arriving = show !== null && show.kind !== 'bought' && landed > 0 ? show.id : null;
  useEffect(() => {
    if (arriving !== null) play('gain');
  }, [arriving, play]);
}
