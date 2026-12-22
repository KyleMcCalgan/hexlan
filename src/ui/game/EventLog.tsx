import type { GameEvent, GameView } from '@/engine';
import { t } from '@/i18n';
import { eventText } from './format';

export function EventLog({ view, events }: { view: GameView; events: readonly GameEvent[] }) {
  const lines = events
    .map((e) => eventText(e, view))
    .filter((l): l is string => l !== null && l !== '')
    .slice(-20)
    .reverse();
  return (
    <>
      {lines.length === 0 ? <p>{t('log.empty')}</p> : null}
      <ol className="flex flex-col gap-1 text-sm" data-testid="log">
        {lines.map((l, i) => (
          <li key={`${String(i)}-${l}`}>{l}</li>
        ))}
      </ol>
    </>
  );
}
