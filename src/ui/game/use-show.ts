import { useCallback, useEffect, useRef, useState } from 'react';
import type { GameEvent, GameView } from '@/engine';
import { newsFrom, revealAt, showFrom, timeline, type Moment, type Show } from './show';

const NEWS_MS = 3500;
/** A tap this soon after the roll is the second half of a double tap, not a wish to skip. */
const DOUBLE_TAP_MS = 400;
const last = (events: readonly GameEvent[]) => events.at(-1)?.version ?? 0;
const REST: Omit<Moment, 'at'> = { revealed: true, flying: false, landed: 0 };

/**
 * Plays the show of the newest events. Only what is on the screen waits for it: the game goes on, and a newer show
 * replaces the running one. Events that were there when the screen opened are not played.
 */
export function useShow(events: readonly GameEvent[], view: GameView | null, alone = false) {
  const [seen, setSeen] = useState(() => last(events));
  const [playing, setPlaying] = useState<{ show: Show; from: number } | null>(null);
  const [moment, setMoment] = useState<Omit<Moment, 'at'>>(REST);
  const [news, setNews] = useState<readonly GameEvent[]>([]);

  const startedAt = useRef(0);

  const newest = last(events);
  if (view !== null && newest !== seen) {
    const fresh = events.filter((e) => e.version > seen);
    setSeen(newest);
    const show = showFrom(fresh, view);
    // Against the computer a tap can end a turn while its dice are still shown; they must not go on into the next one.
    if (alone && show === null && playing?.show.kind === 'roll') {
      if (fresh.some((e) => e.type === 'TURN_ENDED')) {
        setPlaying(null);
        setMoment(REST);
      }
    }
    if (show !== null) {
      setPlaying({ show, from: 0 });
      setMoment({ ...REST, revealed: revealAt(show) === 0 });
    }
    const told = newsFrom(fresh, view);
    if (told.length > 0) setNews(told);
  }

  useEffect(() => {
    if (playing === null) return;
    if (playing.from === 0) startedAt.current = performance.now();
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const { moments, end } = timeline(playing.show, calm);
    const timers = moments
      .filter((m) => m.at >= playing.from)
      .map((m) =>
        window.setTimeout(() => {
          setMoment(m);
        }, m.at - playing.from),
      );
    timers.push(
      window.setTimeout(() => {
        setPlaying(null);
        setMoment(REST);
      }, end - playing.from),
    );
    return () => {
      timers.forEach((id) => {
        window.clearTimeout(id);
      });
    };
  }, [playing]);

  useEffect(() => {
    if (news.length === 0) return;
    const timer = window.setTimeout(() => {
      setNews([]);
    }, NEWS_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [news]);

  /** Goes straight to the result of the roll. */
  const skip = useCallback(() => {
    if (performance.now() - startedAt.current < DOUBLE_TAP_MS) return;
    setPlaying((p) => (p === null || p.from > 0 ? p : { ...p, from: revealAt(p.show) }));
  }, []);

  return {
    show: playing?.show ?? null,
    ...moment,
    /** The dice are still moving, so nobody should see or use the result yet. */
    rolling: playing?.show.kind === 'roll' && !moment.revealed,
    news,
    skip,
    /** New events have come and this render is about to be done again: `rolling` is not yet true to them. */
    stale: view !== null && newest !== seen,
  };
}
