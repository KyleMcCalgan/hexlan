import type { CSSProperties } from 'react';
import type { EmoteId } from '@/session';
import { COLOURS, DRAWINGS } from './drawings';

/** One emote as a sticker: its shadow, a thick cream edge and the drawing itself. It moves once when `play` is set. */
export function EmoteArt({ id, play = false }: { id: EmoteId; play?: boolean }) {
  const [a, b, c, d] = COLOURS[id];
  const drawing = DRAWINGS[id];
  return (
    <svg
      viewBox="0 0 120 124"
      className={play ? 'em go' : 'em'}
      style={{ '--a': a, '--b': b, '--c': c, '--d': d } as CSSProperties}
      aria-hidden="true"
      focusable="false"
    >
      <g className="edge under" transform="translate(0 4)">
        {drawing}
      </g>
      <g className="edge">{drawing}</g>
      {drawing}
    </svg>
  );
}
