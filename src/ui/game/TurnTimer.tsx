import { useEffect, useState } from 'react';
import { t } from '@/i18n';
import type { TurnClock } from '@/session';
import { Art } from '../art';

/** From here on it asks for attention. */
const HURRY_S = 5;

/** The seconds left of the turn (D-077). Everybody sees the same, whoever's turn it is. */
export function TurnTimer({ clock }: { clock: TurnClock | null }) {
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => {
    if (clock === null) return;
    const tick = () => {
      setNow(performance.now());
    };
    const timer = window.setInterval(tick, 200);
    return () => {
      window.clearInterval(timer);
    };
  }, [clock]);
  if (clock === null) return null;
  const full = Math.ceil(clock.totalMs / 1000);
  const n = Math.min(full, Math.max(0, Math.ceil((clock.endsAt - now) / 1000)));
  return (
    <span
      role="timer"
      aria-label={t('hud.timeLeft', { n })}
      className="pill turn-timer"
      data-hurry={n <= HURRY_S}
      data-testid="turn-timer"
    >
      <Art name="clock" size={18} />
      <span className="tabular-nums">{n}</span>
    </span>
  );
}
