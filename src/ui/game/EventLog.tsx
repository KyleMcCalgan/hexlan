import { memo } from 'react';
import type { GameEvent, GameView } from '@/engine';
import { t } from '@/i18n';
import { Art, Die } from '../art';
import { SeatLabel } from './SeatLabel';
import { CARD_ART } from './DevCard';
import { logGroups, type LogGroup, type LogPart } from './log-rows';

const SIGN = { gain: '+', loss: '\u2212' } as const;

function Part({ view, part }: { view: GameView; part: LogPart }) {
  switch (part.kind) {
    case 'seat':
      return <SeatLabel view={view} seat={part.seat} size={16} />;
    case 'dice':
      return (
        <span className="log-group">
          <Die value={part.dice[0]} size={24} />
          <Die value={part.dice[1]} size={24} />
          <b className="log-total">{part.total}</b>
        </span>
      );
    case 'cards':
    case 'hidden':
      return (
        <span className="log-count" data-way={part.way}>
          {part.way === undefined ? '' : SIGN[part.way]}
          {part.count}
          <Art name={part.kind === 'cards' ? part.resource : 'cardBack'} size={24} />
        </span>
      );
    case 'art':
      return <Art name={part.art} size={24} />;
    case 'devcard':
      return (
        <span className="log-group">
          <Art name={CARD_ART[part.card]} size={24} />
          <b>{t(`dev.${part.card}`)}</b>
        </span>
      );
    case 'token':
      return (
        <span className="log-token" data-hot={part.token === 6 || part.token === 8}>
          {part.token}
        </span>
      );
    case 'word':
      return <span>{part.text}</span>;
    case 'group':
      return (
        <span className="log-group">
          <Parts view={view} parts={part.parts} />
        </span>
      );
  }
}

function Parts({ view, parts }: { view: GameView; parts: readonly LogPart[] }) {
  // A row never changes once it is written, so the place of a picture in it is a good enough key.
  return parts.map((part, i) => <Part key={i} view={view} part={part} />);
}

function Heading({ view, group }: { view: GameView; group: LogGroup }) {
  if (group.seat === null || group.turn === null)
    return (
      <div className="log-head" role="heading" aria-level={3}>
        {t(group.kind === 'start' ? 'log.start' : 'log.earlier')}
      </div>
    );
  // Not an h3: those are in the display face, which has one weight, and the player's name is bold.
  return (
    <div className="log-head" role="heading" aria-level={3}>
      <span className="sr-only">{group.text}</span>
      <span className="log-head-seen" aria-hidden="true">
        <SeatLabel view={view} seat={group.seat} size={18} />
        <span>{t('log.turn', { turn: group.turn })}</span>
      </span>
    </div>
  );
}

/** Up to 200 rows of pictures: drawn again only when something has happened, not with every flying card. */
export const EventLog = memo(function EventLog({
  view,
  events,
}: {
  view: GameView;
  events: readonly GameEvent[];
}) {
  const groups = logGroups(events, view);
  return (
    <>
      {groups.length === 0 ? <p>{t('log.empty')}</p> : null}
      <ol className="log" data-testid="log">
        {groups.map((group) => (
          <li key={group.key}>
            <Heading view={view} group={group} />
            <ol>
              {group.rows.map((row) => (
                <li key={row.key} className="log-row" data-muted={row.muted}>
                  <span className="sr-only">{row.text}</span>
                  {row.lead === null ? null : (
                    <span className="log-who" aria-hidden="true">
                      <SeatLabel view={view} seat={row.lead} size={16} />
                    </span>
                  )}
                  <span className="log-what" aria-hidden="true">
                    <Parts view={view} parts={row.parts} />
                  </span>
                </li>
              ))}
            </ol>
          </li>
        ))}
      </ol>
    </>
  );
});
