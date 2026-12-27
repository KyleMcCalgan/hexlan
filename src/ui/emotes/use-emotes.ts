import { useEffect, useRef, useState } from 'react';
import type { SeatId } from '@/engine';
import { EMOTE_GAP_MS, type Emote, type GameSession } from '@/session';
import { mutedIn, useEmoteStore, useSoundStore } from '@/stores';

/** How long one stays, as in theme/emotes.css. */
const SHOWN_MS = 2_600;

export interface ShownEmote {
  key: number;
  seat: SeatId;
  emote: Emote;
}

export interface Emotes {
  /** Whether there are emotes in this game on this phone. */
  on: boolean;
  /** One per player at the most: a new one takes the place of the old. */
  shown: readonly ShownEmote[];
  /** When this player's last one was sent, on `performance.now()`, while the next has to wait. */
  sentAt: number | null;
  send: (emote: Emote) => void;
  muted: readonly SeatId[];
  setMuted: (seat: SeatId, muted: boolean) => void;
}

/** What the players show each other for a moment (D-117). `possible` is false against the computer. */
export function useEmotes(
  session: GameSession,
  me: SeatId | null,
  game: string,
  possible: boolean,
): Emotes {
  const on = useEmoteStore((s) => s.on) && possible;
  const muted = useEmoteStore((s) => mutedIn(s, game));
  const [shown, setShown] = useState<readonly ShownEmote[]>([]);
  const [sentAt, setSentAt] = useState<number | null>(null);
  const last = useRef(0);
  const timers = useRef(new Set<number>());

  useEffect(() => {
    const running = timers.current;
    return () => {
      for (const timer of running) window.clearTimeout(timer);
      running.clear();
    };
  }, []);
  const [{ later, show }] = useState(() => {
    const wait = (ms: number, then: () => void) => {
      const timer = window.setTimeout(() => {
        timers.current.delete(timer);
        then();
      }, ms);
      timers.current.add(timer);
    };
    return {
      later: wait,
      show: (seat: SeatId, emote: Emote) => {
        last.current += 1;
        const key = last.current;
        setShown((all) => [...all.filter((x) => x.seat !== seat), { key, seat, emote }]);
        useSoundStore
          .getState()
          .play(emote.kind === 'badge' ? 'emote-badge' : (`emote-${emote.id}` as const));
        wait(SHOWN_MS, () => {
          setShown((all) => all.filter((x) => x.key !== key));
        });
      },
    };
  });

  useEffect(() => {
    if (!possible) return;
    return session.emoteNews.subscribe((news) => {
      const store = useEmoteStore.getState();
      if (news !== null && store.on && !mutedIn(store, game).includes(news.seat))
        show(news.seat, news.emote);
    });
  }, [session, game, possible, show]);

  return {
    on,
    shown: on ? shown.filter((x) => !muted.includes(x.seat)) : [],
    sentAt,
    send: (emote) => {
      if (me === null || !session.sendEmote(emote)) return;
      show(me, emote);
      setSentAt(performance.now());
      later(EMOTE_GAP_MS, () => {
        setSentAt(null);
      });
    },
    muted,
    setMuted: (seat, next) => {
      useEmoteStore.getState().setMuted(game, seat, next);
    },
  };
}
