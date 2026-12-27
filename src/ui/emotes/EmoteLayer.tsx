import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import type { GameView } from '@/engine';
import { emotesEn } from '@/i18n';
import { SeatBadge } from '../board/SeatMarker';
import { BadgeName, ShownBadgeArt } from '../badges/on-demand';
import { colourIndex } from '../game/format';
import { EmoteArt } from './EmoteArt';
import { placeOf } from './place';
import type { ShownEmote } from './use-emotes';

/** One player's emote or badge with their name, on top of everything and in the way of nothing. */
function EmotePop({ view, shown }: { view: GameView; shown: ShownEmote }) {
  const { seat, emote } = shown;
  const mine = seat === view.forSeat;
  const badge = emote.kind === 'badge';
  const player = view.seats[seat];
  const ref = useRef<HTMLDivElement>(null);
  // Measured once: it stays where it has come up.
  const [place] = useState(() => placeOf(seat, mine, badge));
  // An open window, such as the winner's, covers everything but what the browser has put on top after it.
  useLayoutEffect(() => {
    const el = ref.current;
    if (el === null || typeof el.showPopover !== 'function') return;
    el.showPopover();
    return () => {
      if (el.matches(':popover-open')) el.hidePopover();
    };
  }, []);
  const shape = colourIndex(player?.colour ?? 'c1');
  const colour = `var(--color-seat-${shape})`;
  const { pill } = place;
  return (
    <>
      {pill === null ? null : (
        <div
          className="emote-glow"
          style={
            {
              '--seat': colour,
              left: pill.left,
              top: pill.top,
              width: pill.width,
              height: pill.height,
            } as CSSProperties
          }
        />
      )}
      <div
        ref={ref}
        popover="manual"
        className="emote-pop"
        style={{ left: place.x, top: place.y }}
        data-testid="emote"
        data-seat={seat}
        data-emote={badge ? emote.badge.id : emote.id}
      >
        <div className="ui-scale">
          <div
            className="emote-body"
            data-badge={badge}
            style={
              {
                '--seat': colour,
                '--dx': `${place.dx}px`,
                '--dy': `${place.dy}px`,
              } as CSSProperties
            }
          >
            {badge ? <ShownBadgeArt badge={emote.badge} /> : <EmoteArt id={emote.id} play />}
            <span className="emote-name">
              <SeatBadge seat={shape} size={16} />
              {mine ? emotesEn.you : (player?.name ?? '')}
            </span>
            {badge ? (
              <span className="emote-what">
                <BadgeName id={emote.badge.id} />
              </span>
            ) : null}
          </div>
        </div>
      </div>
    </>
  );
}

/** What the players show each other at the moment (D-117). */
export function EmoteLayer({ view, shown }: { view: GameView; shown: readonly ShownEmote[] }) {
  const last = shown.at(-1);
  return (
    <>
      <div aria-hidden="true">
        {shown.map((s) => (
          <EmotePop key={s.key} view={view} shown={s} />
        ))}
      </div>
      <p role="status" className="sr-only" data-testid="emote-said">
        {last === undefined ? null : (
          <>
            {last.seat === view.forSeat ? emotesEn.you : view.seats[last.seat]?.name}:{' '}
            {last.emote.kind === 'badge' ? (
              <BadgeName id={last.emote.badge.id} />
            ) : (
              emotesEn[last.emote.id]
            )}
          </>
        )}
      </p>
    </>
  );
}
