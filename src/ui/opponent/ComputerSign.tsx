import { createContext, useContext } from 'react';
import type { SeatId } from '@/engine';
import { t } from '@/i18n';
import type { BotLevel } from '@/session';
import { Portrait } from './Portrait';

/** The computer's seat of the game on the screen; null when only people play. */
export const ComputerContext = createContext<{ seat: SeatId; level: BotLevel } | null>(null);

/** Says beside a player that it is the computer: its picture, and the word for a screen reader. */
export function ComputerSign({ seat, size }: { seat: SeatId; size: number }) {
  const computer = useContext(ComputerContext);
  if (computer?.seat !== seat) return null;
  return (
    <span className="inline-flex shrink-0" data-testid="computer-sign">
      <Portrait level={computer.level} size={size} />
      <span className="sr-only">{t('computer.sign')}</span>
    </span>
  );
}
