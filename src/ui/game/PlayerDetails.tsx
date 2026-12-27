import { useContext } from 'react';
import type { DevCardType, GameView, SeatId } from '@/engine';
import { t } from '@/i18n';
import { Art, type ArtName } from '../art';
import { Button } from '../components/Button';
import { EmoteSwitch } from '../emotes/EmoteButton';
import type { Emotes } from '../emotes/use-emotes';
import { ComputerContext, ComputerSign } from '../opponent/ComputerSign';
import { seatName } from './format';
import { PiecesLeft } from './Scoreboard';

/** Everything the table knows about one player: what they hold, their awards, pieces and played cards. */
export function PlayerDetails({
  view,
  id,
  offline,
  tradeReason,
  onTrade,
  emotes,
}: {
  view: GameView;
  id: SeatId;
  offline: boolean;
  /** Why no offer can be made now. */
  tradeReason: string | undefined;
  /** Null when this is the player's own page, or the game has no trading between players. */
  onTrade: (() => void) | null;
  /** A replay has none. */
  emotes?: Emotes;
}) {
  const computer = useContext(ComputerContext);
  const p = view.seats[id];
  if (p === undefined) return null;
  const { longestRoad, largestArmy } = view.awards;
  const facts: [ArtName, string, string | null][] = [
    [
      'star',
      t('players.points', { n: view.forSeat === id ? (view.me?.totalVp ?? 0) : p.publicVp }),
      null,
    ],
    ['hand', t(p.handCount === 1 ? 'players.handOne' : 'players.hand', { n: p.handCount }), null],
    [
      'cards',
      t(p.devCardCount === 1 ? 'players.devOne' : 'players.devMany', { n: p.devCardCount }),
      null,
    ],
    [
      'knight',
      t(p.playedKnights === 1 ? 'players.knightOne' : 'players.knightMany', {
        n: p.playedKnights,
      }),
      largestArmy.holder === id ? t('players.largestArmy') : null,
    ],
    [
      'road',
      t('players.roadLong', { n: p.longestRoadLength }),
      longestRoad.holder === id ? t('players.longestRoad') : null,
    ],
  ];
  const played = new Map<DevCardType, number>();
  for (const c of p.playedDevCards) played.set(c, (played.get(c) ?? 0) + 1);
  return (
    <div className="flex flex-col gap-2" data-testid="player">
      {computer?.seat === id ? (
        <p className="flex items-center justify-center gap-2 font-bold">
          <ComputerSign seat={id} size={36} />
          <span aria-hidden="true">{t('computer.chip')}</span>
        </p>
      ) : null}
      {offline ? <p className="font-bold text-bad">{t('players.offline')}</p> : null}
      <ul className="facts">
        {facts.map(([art, text, award]) => (
          <li key={art} className="card-row fact">
            <Art name={art} size={28} />
            <span className="min-w-0 grow">
              {text}
              {award === null ? null : (
                <span className="chip chip-award mt-0.5 w-fit">
                  <Art name="laurel" size={16} />
                  {award}
                </span>
              )}
            </span>
          </li>
        ))}
        <li className="card-row fact flex-wrap">
          <span className="text-sm">{t('players.pieces')}</span>
          <PiecesLeft left={p.remaining} />
        </li>
      </ul>
      <p className="text-center text-sm font-bold">
        {played.size === 0
          ? t('players.playedNone')
          : t('players.played', {
              list: [...played].map(([c, n]) => `${t(`dev.${c}`)} ×${String(n)}`).join(', '),
            })}
      </p>
      <div className="player-actions empty:hidden">
        {onTrade === null ? null : (
          <Button variant="primary" disabledReason={tradeReason} onClick={onTrade}>
            {t('players.tradeWith', { name: seatName(view, id) })}
          </Button>
        )}
        {emotes?.on === true && id !== view.forSeat ? (
          <EmoteSwitch
            label={t('emotes.of', { name: seatName(view, id) })}
            on={!emotes.muted.includes(id)}
            onChange={(on) => {
              emotes.setMuted(id, !on);
            }}
          />
        ) : null}
      </div>
    </div>
  );
}
