import { Suspense } from 'react';
import { quietly } from '../components/quietly';
import type { LobbyGameProps } from './LobbyGame';

// Everything about the Seas rules is fetched when it is needed; this is all that the app starts with.

/** In the lobby. When it cannot be fetched, the lobby is as it was: for the ordinary game. */
const Choice = quietly(() => import('./LobbyGame').then((m) => m.LobbyGame));

export function LobbyGame(props: LobbyGameProps) {
  return (
    <Suspense fallback={null}>
      <Choice {...props} />
    </Suspense>
  );
}
