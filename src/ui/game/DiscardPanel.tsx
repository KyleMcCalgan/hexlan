import { useState } from 'react';
import type { Action, GameEvent, GameHints, GameView, Resource, SeatId } from '@/engine';
import { t } from '@/i18n';
import { Art } from '../art';
import { SeatBadge } from '../board/SeatMarker';
import { Button } from '../components/Button';
import { CardPicker } from './CardPicker';
import { RESOURCE_LIST, colourIndex, seatName } from './format';

interface DiscardPanelProps {
  view: GameView;
  hints: GameHints;
  run: (action: Action) => void;
}

/** Shown to a seat that must discard after a 7. */
export function DiscardPanel({ view, hints, run }: DiscardPanelProps) {
  const [chosen, setChosen] = useState<Record<Resource, number>>({
    brick: 0,
    lumber: 0,
    wool: 0,
    grain: 0,
    ore: 0,
  });
  const hand = view.me?.hand;
  const owed = hints.discardOwed;
  if (owed === 0 || hand === undefined) return null;
  const total = RESOURCE_LIST.reduce((n, r) => n + chosen[r], 0);
  return (
    <div data-testid="discard" className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <p className="font-display text-lg">{t('discard.need', { count: owed })}</p>
        <p role="status" className="bubble py-1">
          {t('discard.progress', { n: total, count: owed })}
        </p>
      </div>
      <CardPicker
        have={hand}
        chosen={chosen}
        full={total >= owed ? t('discard.enough') : undefined}
        onChange={(r, n) => {
          setChosen((c) => ({ ...c, [r]: n }));
        }}
      />
      <div className="self-center">
        <Button
          variant="primary"
          className="w-48 text-lg"
          disabledReason={total === owed ? undefined : t('discard.need', { count: owed })}
          onUnavailable={() => undefined}
          onClick={() => {
            run({
              type: 'DISCARD',
              cards: Object.fromEntries(
                RESOURCE_LIST.filter((r) => chosen[r] > 0).map((r) => [r, chosen[r]]),
              ),
            });
          }}
        >
          {t('discard.confirm')}
        </Button>
      </div>
    </div>
  );
}

/** For everybody who has no cards to discard, or is done: who the game is waiting for. */
export function DiscardWait({ view, events }: { view: GameView; events: readonly GameEvent[] }) {
  // Since the last roll; after a reconnection these events may be missing, and then nobody is marked as done.
  const roll = events.map((e) => e.type).lastIndexOf('DICE_ROLLED');
  const done = new Set<SeatId>(
    events.slice(roll + 1).flatMap((e) => (e.type === 'DISCARDED' ? [e.seat] : [])),
  );
  return (
    <section
      className="discard-wait bubble flex w-50 text-left flex-col gap-1 p-1.5"
      aria-label={t('discardWait.title')}
      data-testid="discard-wait"
    >
      <h2 className="text-center text-sm">{t('discardWait.title')}</h2>
      <ul className="flex flex-col gap-1">
        {view.seatOrder.map((id) => {
          const busy = (view.turn.discardsOwed[id] ?? 0) > 0;
          return (
            <li key={id} className="card-row flex items-center gap-1.5 px-1.5 py-0.5">
              <SeatBadge seat={colourIndex(view.seats[id]?.colour ?? 'c1')} size={20} />
              <span className="min-w-0 grow truncate">{seatName(view, id)}</span>
              {done.has(id) ? <Art name="check" size={16} className="text-leaf-500" /> : null}
              <span className="text-xs">
                {t(
                  busy
                    ? 'discardWait.busy'
                    : done.has(id)
                      ? 'discardWait.done'
                      : 'discardWait.none',
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
