import { useEffect, useState } from 'react';
import type { GameEvent, GameView } from '@/engine';
import { seasNews, type Tip } from './model';
import { s } from './text';

const NEWS_MS = 3500;
const TIP_MS = 9000;
const TIP_AFTER_MS = 500;
/** What has been explained, by game: once in a game is enough. */
const told = new Map<Tip, string>();

/** Short messages about what has just happened, for as long as the others stay. */
export function SeasNews({
  view,
  events,
  waiting,
}: {
  view: GameView;
  events: readonly GameEvent[];
  /** The dice are still moving: nothing may be told yet. */
  waiting: boolean;
}) {
  const newest = events.at(-1)?.version ?? 0;
  /** Events that were there when the screen opened are not told. */
  const [seen, setSeen] = useState(newest);
  const [lines, setLines] = useState<readonly string[]>([]);
  if (newest !== seen && !waiting) {
    setSeen(newest);
    const fresh = seasNews(
      events.filter((e) => e.version > seen),
      view,
    );
    if (fresh.length > 0) setLines(fresh.slice(-2));
  }
  useEffect(() => {
    if (lines.length === 0) return;
    const timer = window.setTimeout(() => {
      setLines([]);
    }, NEWS_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [lines]);
  return lines.map((text, i) => (
    <p key={`${seen}-${i}`} className="bubble pop" role="status" data-testid="news">
      {text}
    </p>
  ));
}

/** One line for somebody who meets ships, gold or a neutral piece for the first time. It goes by itself. */
export function SeasTip({ tip, game }: { tip: Tip | null; game: string }) {
  const [shown, setShown] = useState<Tip | null>(null);
  useEffect(() => {
    if (tip === null || told.get(tip) === game) return;
    const timers = [
      // A moment later, when the eye has seen what it is about.
      window.setTimeout(() => {
        told.set(tip, game);
        setShown(tip);
      }, TIP_AFTER_MS),
      window.setTimeout(() => {
        setShown(null);
      }, TIP_AFTER_MS + TIP_MS),
    ];
    return () => {
      timers.forEach((id) => {
        window.clearTimeout(id);
      });
    };
  }, [tip, game]);
  return shown === null || shown !== tip ? null : (
    <p className="bubble seas-tip" role="status" data-testid="tip">
      {s(`tip.${shown}`)}
    </p>
  );
}
