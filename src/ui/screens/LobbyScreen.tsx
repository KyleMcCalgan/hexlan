import { useEffect, useState, type ReactNode } from 'react';
import type { ColourId, SeatId } from '@/engine';
import { t } from '@/i18n';
import type { LobbySeat, LobbyState, StartBlocker } from '@/protocol';
import { CLASSIC_PAINT, isPaintFree, paintOf, type SessionError } from '@/session';
import { useProfileStore, useScreenStore, useSessionStore, type ActiveSession } from '@/stores';
import { Button } from '../components/Button';
import { Dialog } from '../components/Dialog';
import { MenuPage, Waiting } from '../components/MenuPage';
import { TileChoice } from '../components/Options';
import { Art } from '../art';
import { SeatBadge } from '../board/SeatMarker';
import { SeatPaints } from '../board/SeatPaints';
import { closeMessage } from '../close-message';
import { colourIndex } from '../game/format';
import { SamePlayerChoice, SamePlayerNotice } from '../leaderboard/SamePlayer';
import { useObservable } from '../hooks/use-observable';
import { usePairing } from '../hooks/use-pairing';
import { LobbyMap } from '../maps/LobbyMap';
import { PairingSheet } from './PairingSheet';

const COLOURS: ColourId[] = ['c1', 'c2', 'c3', 'c4'];

export function LobbyScreen() {
  const session = useSessionStore((s) => s.session);
  const navigate = useScreenStore((s) => s.navigate);
  useEffect(() => {
    if (session === null) navigate('home');
  }, [session, navigate]);
  if (session === null) return null;
  return <Painted session={session} />;
}

function Painted({ session }: { session: ActiveSession }) {
  return (
    <SeatPaints lobby={useObservable(session.lobby)}>
      <LobbyView session={session} />
    </SeatPaints>
  );
}

function isTaken(seat: LobbySeat): boolean {
  return seat.state !== 'empty' && seat.state !== 'reserved';
}

function seatName(lobby: LobbyState, seat: SeatId): string {
  const found = lobby.seats.find((s) => s.seat === seat);
  return found !== undefined && found.name !== '' ? found.name : t(`seat.${seat}`);
}

function blockerText(lobby: LobbyState, b: StartBlocker): string {
  switch (b.code) {
    case 'NEED_PLAYERS':
      return t('blocker.NEED_PLAYERS', { missing: b.missing });
    case 'SEAT_NOT_CONNECTED':
      return t('blocker.SEAT_NOT_CONNECTED', { seat: seatName(lobby, b.seat) });
    case 'WAITING_READY':
      return t('blocker.WAITING_READY', { seat: seatName(lobby, b.seat) });
    case 'PAIRING_OPEN':
      return t('blocker.PAIRING_OPEN');
    case 'NOT_OPEN':
      return t('blocker.NOT_OPEN');
  }
}

const refusal = (error: SessionError): string =>
  error.code === 'REFUSED' ? error.reason : error.code;

function LobbyView({ session }: { session: ActiveSession }) {
  const navigate = useScreenStore((s) => s.navigate);
  const discard = useSessionStore((s) => s.discard);
  const lobby = useObservable(session.lobby);
  const status = useObservable(session.status);
  const mySeat = useObservable(session.mySeat);
  const connection = useObservable(session.connection);
  const closeReason = useObservable(session.closeReason);
  const rejection = useObservable(session.lastRejection);
  const plan = useObservable(session.startPlan);
  const pairing = usePairing();
  useEffect(() => {
    if (status === 'playing' || status === 'paused' || status === 'ended') navigate('game');
  }, [status, navigate]);
  const [message, setMessage] = useState<string | null>(null);
  const [editing, setEditing] = useState<SeatId | null>(null);

  const addPlayer = async () => {
    if (session.role !== 'host') return;
    setMessage(null);
    await pairing.open(
      () => session.addPlayer(),
      (reason) => {
        setMessage(t('lobby.addFailed', { reason }));
      },
    );
  };

  const goHome = () => {
    discard();
    navigate('home');
  };

  if (status === 'closed') {
    return (
      <MenuPage title={t('lobby.title')}>
        <p role="alert" className="menu-notice">
          {closeReason === null ? t('closed.host_lost') : closeMessage(closeReason)}
        </p>
        <Button variant="primary" large onClick={goHome}>
          {t('closed.home')}
        </Button>
      </MenuPage>
    );
  }

  if (lobby === null) {
    return (
      <MenuPage title={t('lobby.title')}>
        <Waiting>{t('lobby.connecting')}</Waiting>
        <Button onClick={goHome}>{t('common.cancel')}</Button>
      </MenuPage>
    );
  }

  if (pairing.preparing) {
    return (
      <MenuPage title={t('pair.title')}>
        <Waiting>{t('pair.preparing')}</Waiting>
      </MenuPage>
    );
  }

  if (pairing.handle !== null && session.role === 'host') {
    return (
      <PairingSheet
        handle={pairing.handle}
        onClose={pairing.close}
        onRetry={() => {
          void addPlayer();
        }}
      />
    );
  }

  const isHost = session.role === 'host';
  // One reason at a time; the ticks in the rows show the rest.
  const blocker = session.role === 'host' ? session.startBlockers()[0] : undefined;
  const blocked = blocker === undefined ? undefined : blockerText(lobby, blocker);
  const started = status === 'playing' || status === 'starting';
  const canEdit = (seat: LobbySeat) =>
    !started && isTaken(seat) && (isHost || seat.seat === mySeat);
  const edited = lobby.seats.find((s) => s.seat === editing && canEdit(s));
  // The first free seat is where the next player goes, so that row is the "Add a player" button.
  const nextFree = isHost && !started ? lobby.seats.find((s) => s.state === 'empty') : undefined;
  const allTaken = lobby.seats.every(isTaken);

  return (
    <MenuPage title={t('lobby.title')}>
      {connection === 'unstable' ? (
        <p role="status" className="menu-notice">
          {t('lobby.connection.unstable')}
        </p>
      ) : null}
      {connection === 'lost' ? (
        <p role="alert" className="menu-notice">
          {t('lobby.connection.lost')}
        </p>
      ) : null}
      {rejection === null ? null : (
        <div role="alert" className="menu-notice">
          {t('reject.generic', { reason: rejection })}{' '}
          <Button
            variant="quiet"
            onClick={() => {
              session.clearRejection();
            }}
          >
            {t('bar.close')}
          </Button>
        </div>
      )}
      {message === null ? null : (
        <p role="alert" className="menu-notice">
          {message}
        </p>
      )}

      <SamePlayerNotice session={session} lobby={lobby} />
      <ul className="flex flex-col gap-2" data-testid="seat-list" aria-label={t('lobby.seats')}>
        {lobby.seats.map((seat) => (
          <li key={seat.seat} data-testid={`seat-${seat.seat}`} className="flex flex-col">
            {seat === nextFree ? (
              <Button
                variant="quiet"
                className="seat seat-add"
                disabledReason={lobby.pairing.open ? t('blocker.PAIRING_OPEN') : undefined}
                onClick={() => {
                  void addPlayer();
                }}
              >
                <span className="seat-ring" aria-hidden="true" />
                <span className="text-lg">{t('lobby.addPlayer')}</span>
                <span className="plus" aria-hidden="true">
                  +
                </span>
              </Button>
            ) : (
              <SeatRow
                seat={seat}
                isMe={seat.seat === mySeat}
                {...(seat.seat === mySeat && !started
                  ? {
                      onReady: (ready: boolean) => {
                        void session.setReady(ready);
                      },
                    }
                  : {})}
                {...(canEdit(seat)
                  ? {
                      onEdit: () => {
                        setEditing(seat.seat);
                      },
                    }
                  : {})}
              />
            )}
          </li>
        ))}
      </ul>
      {isHost && !started && allTaken && lobby.seats.length < 4 ? (
        <p className="text-center text-sm text-ink-700">{t('lobby.full')}</p>
      ) : null}

      {started && plan !== null ? (
        <p role="status" className="menu-notice">
          {t('game.started')} {t('game.order')}:{' '}
          {plan.seatOrder.map((s) => seatName(lobby, s)).join(', ')}
        </p>
      ) : null}

      {!started ? (
        <>
          <LobbyMap
            board={lobby.config.board}
            onChange={
              session.role === 'host'
                ? (board) => {
                    void session.updateConfig({ board }).then((r) => {
                      setMessage(r.ok ? null : t('maps.playFailed', { reason: refusal(r.error) }));
                    });
                  }
                : null
            }
          />
          <button
            type="button"
            className="card-row seat"
            onClick={() => {
              navigate('rules');
            }}
          >
            <span className="flex min-w-0 grow flex-col">
              <span className="text-lg font-extrabold">
                {isHost ? t('lobby.rules') : t('lobby.rulesView')}
              </span>
              <span data-testid="rules-summary" className="text-sm text-ink-700">
                {t('lobby.rulesSummary', {
                  players: lobby.config.playerCount,
                  target: lobby.config.victoryTarget,
                })}
              </span>
            </span>
            <Art name="chevron" size={18} />
          </button>
          {session.role === 'host' ? (
            <div className="flex flex-col gap-2">
              <Button
                variant="primary"
                large
                disabledReason={blocked}
                // The reason always stands under the button.
                onUnavailable={() => undefined}
                aria-describedby={blocked === undefined ? undefined : 'start-blockers'}
                onClick={() => {
                  void session.start().then((r) => {
                    if (!r.ok) setMessage(t('lobby.startFailed', { reason: refusal(r.error) }));
                  });
                }}
              >
                {t('lobby.start')}
              </Button>
              {blocked === undefined ? null : (
                <p
                  id="start-blockers"
                  data-testid="start-blockers"
                  className="text-center text-sm font-bold"
                >
                  {blocked}
                </p>
              )}
            </div>
          ) : null}
        </>
      ) : null}
      <Button variant="quiet" onClick={goHome}>
        {isHost ? t('lobby.closeLobby') : t('lobby.leave')}
      </Button>
      {edited === undefined ? null : (
        <SeatDialog
          key={edited.seat}
          seat={edited}
          lobby={lobby}
          session={session}
          onClose={() => {
            setEditing(null);
          }}
        />
      )}
    </MenuPage>
  );
}

/**
 * One seat: who it is, and whether they are ready. The name is a button where the person may change it: their own,
 * or any for the host. The tick is a checkbox in the person's own row and only a picture in the others.
 */
function SeatRow({
  seat,
  isMe,
  onReady,
  onEdit,
}: {
  seat: LobbySeat;
  isMe: boolean;
  onReady?: (ready: boolean) => void;
  onEdit?: () => void;
}) {
  if (!isTaken(seat))
    return (
      <div className="card-row seat">
        <span className="seat-ring" aria-hidden="true" />
        <span>
          {t(`seat.${seat.seat}`)}: {t(`lobby.state.${seat.state}`)}
        </span>
      </div>
    );
  const who: ReactNode = (
    <>
      {seat.colour === null ? (
        <span className="seat-ring" aria-hidden="true" />
      ) : (
        <SeatBadge seat={colourIndex(seat.colour)} size={40} />
      )}
      <span className="flex min-w-0 flex-col items-start gap-1">
        <span className="flex w-full min-w-0 items-center gap-1">
          <span className="seat-name">{seat.name}</span>
          {isMe ? <span className="shrink-0 text-sm">({t('common.you')})</span> : null}
          {onEdit === undefined ? null : <Art name="chevron" size={14} />}
        </span>
        <span className="sr-only">
          {seat.colour === null ? t('colour.none') : t(`colour.${seat.colour}`)}
        </span>
        {seat.isHost || seat.state !== 'connected' ? (
          <span className="flex flex-wrap gap-1">
            {seat.isHost ? <span className="chip chip-award px-2">{t('common.host')}</span> : null}
            {seat.state === 'connected' ? null : (
              <span className="chip text-bad">{t(`lobby.state.${seat.state}`)}</span>
            )}
          </span>
        ) : null}
      </span>
    </>
  );
  const tick = (
    <span className="ready-box" data-on={seat.ready} aria-hidden="true">
      {seat.ready ? <Art name="check" size={22} /> : null}
    </span>
  );
  return (
    <div className="card-row seat-row">
      {onEdit === undefined ? (
        <div className="seat">{who}</div>
      ) : (
        <button type="button" className="seat" aria-haspopup="dialog" onClick={onEdit}>
          {who}
          <span className="sr-only">{t('lobby.edit')}</span>
        </button>
      )}
      {onReady === undefined ? (
        <span className="ready">
          {tick}
          <span>{seat.ready ? t('lobby.ready') : t('lobby.notReady')}</span>
        </span>
      ) : (
        <label className="ready ready-mine">
          <input
            type="checkbox"
            checked={seat.ready}
            onChange={(event) => {
              onReady(event.target.checked);
            }}
          />
          {tick}
          <span>{t('lobby.ready')}</span>
        </label>
      )}
    </div>
  );
}

/** Name and colour of a seat; the host can also remove the player. */
function SeatDialog({
  seat,
  lobby,
  session,
  onClose,
}: {
  seat: LobbySeat;
  lobby: LobbyState;
  session: ActiveSession;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(seat.name);
  const [error, setError] = useState<string | null>(null);
  // The player's own name and colour are remembered for the next game (D-081).
  const mine = seat.seat === session.mySeat.get();
  const change = async (patch: { name?: string; paint?: string }): Promise<boolean> => {
    const r =
      session.role === 'host'
        ? await session.setSeatProfile(seat.seat, patch)
        : await session.setProfile(patch);
    setError(
      r.ok
        ? null
        : t('lobby.editFailed', {
            reason: r.error.code === 'REFUSED' ? r.error.reason : r.error.code,
          }),
    );
    return r.ok;
  };
  const saveName = async () => {
    if (draft.trim() === '') return;
    if (draft !== seat.name) {
      if (!(await change({ name: draft }))) return;
      if (mine) useSessionStore.getState().setPlayerName(draft.trim());
    }
    onClose();
  };

  return (
    <Dialog title={t(`seat.${seat.seat}`)} onClose={onClose} testId="seat-dialog">
      {error === null ? null : (
        <p role="alert" className="menu-notice">
          {error}
        </p>
      )}
      <form
        className="flex flex-col gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void saveName();
        }}
      >
        <label>
          <span className="group-title block">{t('lobby.rename')}</span>
          <input
            type="text"
            value={draft}
            maxLength={20}
            onChange={(event) => {
              setDraft(event.target.value);
            }}
            className="field text-center"
          />
        </label>
        <Button
          type="submit"
          variant="confirm"
          disabledReason={draft.trim() === '' ? t('home.nameNeeded') : undefined}
        >
          {t('lobby.setName')}
        </Button>
      </form>
      <TileChoice
        label={t('lobby.colour')}
        value={seat.colour === null ? null : paintOf({ colour: seat.colour, paint: seat.paint })}
        tileWidth={120}
        tiles={COLOURS.map((c) => {
          const owner = lobby.seats.find(
            (s) =>
              s.seat !== seat.seat &&
              s.paint !== undefined &&
              !isPaintFree(CLASSIC_PAINT[c], [s.paint]),
          );
          return {
            value: CLASSIC_PAINT[c],
            text: t(`colour.${c}`) + (owner === undefined ? '' : ` (${owner.name})`),
            icon: (
              <SeatBadge
                seat={colourIndex(seat.colour ?? 'c1')}
                paint={CLASSIC_PAINT[c]}
                size={28}
              />
            ),
            disabled: owner !== undefined,
          };
        })}
        onChange={(paint) => {
          void change({ paint });
          if (mine) useProfileStore.getState().setPaint(paint);
        }}
      />
      <SamePlayerChoice session={session} lobby={lobby} seat={seat} onDone={onClose} />
      {session.role === 'host' && !seat.isHost && lobby.status === 'open' ? (
        <Button
          variant="danger"
          onClick={() => {
            void session.kick(seat.seat);
            onClose();
          }}
        >
          {t('lobby.kick')}
        </Button>
      ) : null}
    </Dialog>
  );
}
