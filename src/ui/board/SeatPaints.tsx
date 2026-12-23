import { useMemo, type CSSProperties, type ReactNode } from 'react';
import type { LobbyState } from '@/protocol';
import { PaintsContext, paintsOf, type Paints } from './seat-paints';

/**
 * Gives everything inside the colours the players of this lobby have chosen (D-090). Within it the ordinary seat
 * colours (`fill-seat-1`, `stroke-seat-2`, `var(--color-seat-3)`) ARE those colours, so parts only need the number of
 * a player's shape (`colourIndex`). The 3D board gets the same ones from `usePaints`.
 */
export function SeatPaints({ lobby, children }: { lobby: LobbyState | null; children: ReactNode }) {
  const key = paintsOf(lobby).join(' ');
  // The lobby is a new object with every heartbeat.
  const paints = useMemo(() => key.split(' ') as unknown as Paints, [key]);
  return <PaintScope paints={paints}>{children}</PaintScope>;
}

/** The same for colours that do not come from a lobby: those a finished game was played in. */
export function PaintScope({ paints, children }: { paints: Paints; children: ReactNode }) {
  const style = Object.fromEntries(
    paints.map((paint, i) => [`--color-seat-${i + 1}`, paint]),
  ) as CSSProperties;
  return (
    <PaintsContext.Provider value={paints}>
      <div className="contents" style={style}>
        {children}
      </div>
    </PaintsContext.Provider>
  );
}
