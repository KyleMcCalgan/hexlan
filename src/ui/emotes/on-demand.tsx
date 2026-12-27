import { Suspense } from 'react';
import type { GameView } from '@/engine';
import type { Emote } from '@/session';
import { Harmless, quietly } from '../components/quietly';
import type { PanelPlace } from './EmotePanel';
import type { ShownEmote } from './use-emotes';

// The drawings and their movements are fetched when a game with emotes begins (performance-budgets.md).
const Layer = quietly(() => import('./all').then((m) => m.EmoteLayer));
const Panel = quietly(() => import('./all').then((m) => m.EmotePanel));

/** What everybody shows at the moment. Always there during a game, so that the first emote is not late. */
export function EmoteLayer(props: { view: GameView; shown: readonly ShownEmote[] }) {
  return (
    <Harmless>
      <Suspense fallback={null}>
        <Layer {...props} />
      </Suspense>
    </Harmless>
  );
}

/** The emotes to choose from. */
export function EmotePanel(props: {
  place: PanelPlace;
  onSend: (emote: Emote) => void;
  onClose: () => void;
}) {
  return (
    <Harmless>
      <Suspense fallback={null}>
        <Panel {...props} />
      </Suspense>
    </Harmless>
  );
}
