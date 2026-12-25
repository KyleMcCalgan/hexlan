import { Suspense, lazy } from 'react';
import type { BotLevel } from '@/session';

interface PortraitProps {
  level: BotLevel;
  size: number;
}

/** The pictures of the two opponents are fetched when one is shown first; until then their room is kept. */
const Picture = lazy(() =>
  import('../art/Opponent').then(
    (m) => ({ default: m.OpponentPortrait }),
    // Only a picture: the name stands beside it.
    () => ({ default: Room }),
  ),
);

function Room({ size }: PortraitProps) {
  return <span className="shrink-0" style={{ width: size, height: size }} aria-hidden="true" />;
}

export function Portrait(props: PortraitProps) {
  return (
    <Suspense fallback={<Room {...props} />}>
      <Picture {...props} />
    </Suspense>
  );
}
