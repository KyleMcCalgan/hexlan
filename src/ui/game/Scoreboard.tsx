import type { GameView, SeatId } from '@/engine';
import { t } from '@/i18n';
import { Art, type ArtName } from '../art';
import { RESOURCE_LIST } from './format';
import { SeatLabel } from './SeatLabel';

/** Where a player's points come from. Cards that others may not know about are null. */
function pointsOf(view: GameView, id: SeatId) {
  const mine = view.forSeat === id;
  const kinds = Object.values(view.pieces.buildings).filter((b) => b.seat === id);
  const open = view.seats[id]?.publicVp ?? 0;
  const secret = mine
    ? (view.me?.totalVp ?? open) - open
    : (view.revealed?.[id]?.hiddenVpCards ?? null);
  return {
    settlements: kinds.filter((b) => b.kind === 'settlement').length,
    cities: 2 * kinds.filter((b) => b.kind === 'city').length,
    islands: view.seats[id]?.bonusVp?.islands ?? 0,
    awards:
      (view.awards.longestRoad.holder === id ? 2 : 0) +
      (view.awards.largestArmy.holder === id ? 2 : 0),
    // Without a card in hand there is nothing to keep secret.
    cards: secret ?? (view.seats[id]?.devCardCount === 0 ? 0 : null),
    total: open + (secret ?? 0),
  };
}

const COLUMNS: readonly [keyof ReturnType<typeof pointsOf>, ArtName][] = [
  ['settlements', 'settlement'],
  ['cities', 'city'],
  ['islands', 'ship'],
  ['awards', 'laurel'],
  ['cards', 'cards'],
];

/** Everybody's points and where they come from, the bank, the deck and the pieces this player has left. */
export function Scoreboard({
  view,
  offline,
  onPlayer,
}: {
  view: GameView;
  offline: readonly SeatId[];
  onPlayer: (seat: SeatId) => void;
}) {
  const columns = COLUMNS.filter(([id]) => id !== 'islands' || view.config.seas !== undefined);
  const mine = view.forSeat === 'public' ? undefined : view.seats[view.forSeat];
  const hidden = view.forSeat === 'public' ? 0 : (pointsOf(view, view.forSeat).cards ?? 0);
  return (
    <>
      {/* The roles say what CSS takes away from a table that is laid out as a grid (upright-info.css). */}
      <table
        className="score-table"
        role="table"
        data-testid="players"
        data-columns={columns.length}
      >
        <thead role="rowgroup">
          <tr role="row">
            <th role="columnheader" scope="col">
              {t('score.player')}
            </th>
            {columns.map(([id, art]) => (
              <th key={id} role="columnheader" scope="col">
                <Art name={art} size={20} className="mx-auto" />
                {t(`score.${id}`)}
              </th>
            ))}
            <th role="columnheader" scope="col">
              <Art name="star" size={20} className="mx-auto" />
              {t('score.total')}
            </th>
          </tr>
        </thead>
        <tbody role="rowgroup">
          {view.seatOrder.map((id) => {
            const p = pointsOf(view, id);
            const active = view.turn.activeSeat === id && view.turn.phase !== 'GAME_OVER';
            return (
              <tr key={id} role="row" data-testid={`player-${id}`} data-active={active}>
                <th role="rowheader" scope="row">
                  <button
                    type="button"
                    className="score-name"
                    onClick={() => {
                      onPlayer(id);
                    }}
                  >
                    <SeatLabel view={view} seat={id} size={24} />
                    {view.forSeat === id ? (
                      <span className="text-xs">({t('players.you')})</span>
                    ) : null}
                    {active ? <span className="sr-only">{t('players.active')}</span> : null}
                    {offline.includes(id) ? (
                      <span className="text-xs text-bad">{t('players.offline')}</span>
                    ) : null}
                    <Art name="chevron" size={11} />
                  </button>
                </th>
                {columns.map(([column]) => (
                  <td key={column} role="cell">
                    {p[column] ?? (
                      <>
                        <span aria-hidden="true">?</span>
                        <span className="sr-only">{t('score.secret')}</span>
                      </>
                    )}
                  </td>
                ))}
                <td role="cell" className="score-total">
                  {p.total}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {hidden > 0 ? (
        <p className="flex items-center gap-1 text-sm font-bold">
          <Art name="lock" size={16} />
          {t(hidden === 1 ? 'score.hiddenOne' : 'score.hidden', { n: hidden })}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2 *:grow">
        <section className="card-row flex flex-col gap-1 px-3 py-2">
          <h3 className="text-base">{t('bank.title')}</h3>
          <ul className="flex flex-wrap gap-1" data-testid="bank">
            {RESOURCE_LIST.map((r) => (
              <li key={r} className="chip">
                <Art name={r} size={20} />
                <span className="sr-only">{t(`resource.${r}`)}</span>
                {view.bankCounts[r]}
              </li>
            ))}
            <li className="chip">
              <Art name="cards" size={20} />
              {t('build.inDeck', { n: view.devDeckCount })}
            </li>
          </ul>
        </section>
        {mine === undefined ? null : (
          <section className="card-row flex flex-col gap-1 px-3 py-2">
            <h3 className="text-base">{t('players.pieces')}</h3>
            <PiecesLeft left={mine.remaining} />
          </section>
        )}
      </div>
    </>
  );
}

export function PiecesLeft({
  left,
}: {
  left: { roads: number; settlements: number; cities: number; ships?: number | undefined };
}) {
  const pieces: [ArtName, string, number][] = [
    ['road', t('build.road'), left.roads],
    ...(left.ships === undefined
      ? []
      : [['ship', t('build.ship'), left.ships] satisfies [ArtName, string, number]]),
    ['settlement', t('build.settlement'), left.settlements],
    ['city', t('build.city'), left.cities],
  ];
  return (
    <ul className="flex flex-wrap gap-1">
      {pieces.map(([art, piece, n]) => (
        <li key={art} className="chip">
          <Art name={art} size={20} />
          <span className="sr-only">{t('players.piecesOf', { piece, n })}</span>
          <span aria-hidden="true">{n}</span>
        </li>
      ))}
    </ul>
  );
}
