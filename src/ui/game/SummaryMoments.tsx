import type { ReactNode } from 'react';
import type { GameStats, GameView, SeatId } from '@/engine';
import { t } from '@/i18n';
import { Art } from '../art';
import { SeatBadge } from '../board/SeatMarker';
import { DevCardGlimpse } from './DevCard';
import { colourIndex, seatName } from './format';
import { bestRollOf, leadOf, most, shortagesOf, takenWithCards } from './moments';
import { SeatLabel } from './SeatLabel';
import { st } from './summary-text';

const PICTURE = 38;

/** Whose moment it was. Several who are level are shown by their shapes. */
function Whose({ view, seats }: { view: GameView; seats: readonly SeatId[] }) {
  const [only] = seats;
  if (only !== undefined && seats.length === 1) return <SeatLabel view={view} seat={only} />;
  return (
    <span className="moment-shared">
      {seats.map((seat) => (
        <span key={seat}>
          <SeatBadge seat={colourIndex(view.seats[seat]?.colour ?? 'c1')} size={20} />
          <span className="sr-only">{seatName(view, seat)}</span>
        </span>
      ))}
    </span>
  );
}

/** One moment: a picture and a large number, whose it was, and a few words. */
function Moment({
  id,
  title,
  picture,
  value,
  happened = value !== null,
  children,
  foot,
}: {
  id: string;
  title: string;
  picture: ReactNode;
  /** Null when there is no number to show. */
  value: ReactNode;
  /** What did not happen stands back and only says so. */
  happened?: boolean;
  children?: ReactNode;
  foot: ReactNode;
}) {
  return (
    <li className="moment" data-faint={!happened} data-testid={`moment-${id}`}>
      <h3>{title}</h3>
      <span className="moment-main">
        {picture}
        {value === null ? null : <b className="loss-number">{value}</b>}
      </span>
      {children}
      <span className="recap-word">{foot}</span>
    </li>
  );
}

const awardText = (times: number) =>
  times === 0 ? st('award.none') : times === 1 ? st('award.once') : st('award.times', { n: times });

/** The best of the game, six of them, each with whose it was. */
export function MomentsPage({ view, stats }: { view: GameView; stats: GameStats }) {
  const order = view.seatOrder;
  const roll = bestRollOf(stats, order);
  const road = most(stats, order, (s) => s.longestRoad);
  const knights = most(stats, order, (s) => s.knights);
  const lead = leadOf(stats, order);
  const taken = most(stats, order, takenWithCards);
  const short = shortagesOf(stats);
  const [taker] = taken?.seats ?? [];
  const took = taker === undefined ? undefined : stats.seats[taker];
  return (
    <ul className="moments" data-testid="moments">
      <Moment
        id="roll"
        title={st('roll')}
        picture={
          roll === null ? (
            <Art name="dice" size={PICTURE} />
          ) : (
            <span
              className="moment-token"
              data-hot={roll.total === 6 || roll.total === 8}
              aria-hidden="true"
            >
              {roll.total}
            </span>
          )
        }
        value={
          roll === null ? null : (
            <>
              <span className="sr-only">
                {st('roll.value', { total: roll.total, n: roll.cards })}
              </span>
              <span aria-hidden="true">+{roll.cards}</span>
            </>
          )
        }
        foot={roll === null ? st('roll.none') : t('sum.turn', { n: roll.turn })}
      >
        {roll === null ? null : <Whose view={view} seats={roll.seats} />}
      </Moment>
      <Moment
        id="road"
        title={st('road')}
        picture={<Art name="road" size={PICTURE} />}
        value={road?.n ?? null}
        foot={road === null ? st('road.none') : awardText(stats.awards.longestRoad)}
      >
        {road === null ? null : <Whose view={view} seats={road.seats} />}
      </Moment>
      <Moment
        id="knights"
        title={st('knights')}
        picture={<Art name="knight" size={PICTURE} />}
        value={knights?.n ?? null}
        foot={knights === null ? st('knights.none') : awardText(stats.awards.largestArmy)}
      >
        {knights === null ? null : <Whose view={view} seats={knights.seats} />}
      </Moment>
      <Moment
        id="lead"
        title={st('lead')}
        picture={<Art name="race" size={PICTURE} />}
        value={lead === null ? null : `+${String(lead.by)}`}
        foot={
          lead === null
            ? st('lead.none')
            : lead.changes === 0
              ? st('lead.never')
              : lead.changes === 1
                ? st('lead.once')
                : st('lead.times', { n: lead.changes })
        }
      >
        {lead === null ? null : <Whose view={view} seats={[lead.seat]} />}
      </Moment>
      <Moment
        id="taken"
        title={st('taken')}
        picture={<Art name="cards" size={PICTURE} />}
        value={taken === null ? null : `+${String(taken.n)}`}
        foot={
          taken === null || taken.seats.length > 1 || took === undefined
            ? taken === null
              ? st('taken.none')
              : null
            : (
                [
                  ['monopoly', took.monopoly.gained],
                  ['year_of_plenty', took.plenty],
                ] as const
              ).map(([type, n]) =>
                n === 0 ? null : (
                  <span key={type} className="moment-part">
                    <DevCardGlimpse type={type} />
                    <span className="sr-only">{t(`dev.${type}`)}</span>
                    {n}
                  </span>
                ),
              )
        }
      >
        {taken === null ? null : <Whose view={view} seats={taken.seats} />}
      </Moment>
      <Moment
        id="short"
        title={st('short')}
        picture={
          short.length === 0 ? (
            <Art name="sacks" size={PICTURE} />
          ) : (
            <span className="moment-short" data-many={short.length > 2}>
              {short.map(({ resource, n }) => (
                <span key={resource}>
                  <span className="sr-only">
                    {st('short.times', { resource: t(`resource.${resource}`), n })}
                  </span>
                  <Art name={resource} size={short.length > 2 ? 26 : PICTURE} />
                  <b aria-hidden="true">×{n}</b>
                </span>
              ))}
            </span>
          )
        }
        value={null}
        happened={short.length > 0}
        foot={short.length === 0 ? st('short.none') : null}
      />
    </ul>
  );
}
