import { Suspense, useEffect, useId, useState, type ReactNode } from 'react';
import type { SeatId } from '@/engine';
import { t } from '@/i18n';
import type { LobbySeat, LobbyState, StartBlocker } from '@/protocol';
import { computerSeat, paintOf, type BotLevel, type SessionError } from '@/session';
import {
  useCapabilitiesStore,
  useScreenStore,
  useSessionStore,
  type ActiveSession,
} from '@/stores';
import { Button } from '../components/Button';
import { Dialog } from '../components/Dialog';
import { MenuPage, Waiting } from '../components/MenuPage';
import { Art } from '../art';
import { SeatBadges } from '../badges/on-demand';
import { SeatBadge } from '../board/SeatMarker';
import { SeatPaints } from '../board/SeatPaints';
import { closeMessage } from '../close-message';
import { colourIndex } from '../game/format';
import { SamePlayerNotice } from '../leaderboard/SamePlayer';
import { useObservable } from '../hooks/use-observable';
import { RoomPanel } from '../online/RoomPanel';
import { usePairing } from '../hooks/use-pairing';
import { paintName } from '../lobby/paint-name';
import { SeatDialog } from '../lobby/SeatDialog';
import { useRememberPaint } from '../lobby/use-remember-paint';
import { LobbyMap } from '../maps/LobbyMap';
import { OpponentDialog } from '../opponent/on-demand';
import { Portrait } from '../opponent/Portrait';
import { LobbyGame } from '../seas/on-demand';
import { prepareGame } from './game-page';
import { PairingSheet } from './PairingSheet';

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
  const screenSleeps = useCapabilitiesStore((s) => s.screenSleeps);
  const pairing = usePairing();
  useEffect(prepareGame, []);
  useEffect(() => {
    if (status === 'playing' || status === 'paused' || status === 'ended') navigate('game');
  }, [status, navigate]);
  const [message, setMessage] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [editing, setEditing] = useState<SeatId | null>(null);
  const rememberPaint = useRememberPaint(lobby?.seats.find((s) => s.seat === mySeat)?.paint);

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
      <MenuPage title={t('lobby.title')} onLeave={goHome}>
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
      <MenuPage title={t('lobby.title')} onLeave={goHome}>
        <Waiting>{t('lobby.connecting')}</Waiting>
        <Button variant="danger" onClick={goHome}>
          {t('common.cancel')}
        </Button>
      </MenuPage>
    );
  }

  if (pairing.preparing) {
    return (
      <MenuPage title={t('pair.title')} onLeave={() => undefined}>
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
  /** The computer's seat; with one, this is a game for one person. */
  const computer = computerSeat(lobby);
  const online = session.role === 'host' && session.room.get() !== null;
  const others = lobby.seats.some((s) => !s.isHost && isTaken(s));
  const leave = () => {
    // The one question on the way out: a wrong tap would cost everybody their connection (D-103).
    if (isHost && computer === null && others) setLeaving(true);
    else goHome();
  };
  // One reason at a time; the ticks in the rows show the rest.
  const blocker = session.role === 'host' ? session.startBlockers()[0] : undefined;
  const blocked = blocker === undefined ? undefined : blockerText(lobby, blocker);
  const started = status === 'playing' || status === 'starting';
  const canEdit = (seat: LobbySeat) =>
    !started &&
    isTaken(seat) &&
    (isHost || seat.seat === mySeat) &&
    // With Seas there is one opponent for now.
    !(seat.seat === computer?.seat && lobby.config.seas !== undefined);
  const edited = lobby.seats.find((s) => s.seat === editing && canEdit(s));
  // The first free seat is where the next player goes, so that row is the "Add a player" button.
  // Online they come by themselves, with the code of the room.
  const nextFree =
    isHost && !started && !online ? lobby.seats.find((s) => s.state === 'empty') : undefined;
  const allTaken = lobby.seats.every(isTaken);

  return (
    <MenuPage title={t(computer === null ? 'lobby.title' : 'computer.title')} onLeave={leave}>
      {connection === 'unstable' ? (
        <p role="status" className="menu-notice">
          {t('lobby.connection.unstable')}
        </p>
      ) : null}
      {connection === 'lost' ? (
        <p role="alert" className="menu-notice">
          {t('lobby.connection.lost')}{' '}
          {session.role === 'client' && session.roomCode !== null ? t('online.back') : null}
        </p>
      ) : null}
      {/* The seat dialog says itself that somebody else was first with a colour. */}
      {rejection === null || (rejection === 'COLOUR_TAKEN' && edited !== undefined) ? null : (
        <div role="alert" className="menu-notice">
          {rejection === 'COLOUR_TAKEN'
            ? t('lobby.colourTaken')
            : t('reject.generic', { reason: rejection })}{' '}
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

      {screenSleeps && computer === null && !started ? (
        <p className="menu-notice text-sm" data-testid="screen-sleeps">
          {t('lobby.screenSleeps')}
        </p>
      ) : null}
      {online && !started ? <RoomPanel session={session} alone={!others} /> : null}
      {computer === null ? <SamePlayerNotice session={session} lobby={lobby} /> : null}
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
                computer={seat.seat === computer?.seat ? computer.level : null}
                alone={computer !== null}
                online={online || (session.role === 'client' && session.roomCode !== null)}
                {...(seat.seat === mySeat && computer === null && !started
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
      {isHost && computer === null && !started && allTaken && lobby.seats.length < 4 ? (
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
          <LobbyGame
            lobby={lobby}
            host={session.role === 'host' ? session : null}
            onResult={(e) => {
              setMessage(e === null ? null : t('rules.rejected', { reason: refusal(e) }));
            }}
          />
          {lobby.config.seas !== undefined ? null : (
            <LobbyMap
              board={lobby.config.board}
              onChange={
                session.role === 'host'
                  ? (board) => {
                      void session.updateConfig({ board }).then((r) => {
                        setMessage(
                          r.ok ? null : t('maps.playFailed', { reason: refusal(r.error) }),
                        );
                      });
                    }
                  : null
              }
            />
          )}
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
                {computer === null
                  ? t('lobby.rulesSummary', {
                      players: lobby.config.playerCount,
                      target: lobby.config.victoryTarget,
                    })
                  : t('computer.rulesSummary', { target: lobby.config.victoryTarget })}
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
      <Button variant="danger" onClick={leave}>
        {isHost ? t('lobby.closeLobby') : t('lobby.leave')}
      </Button>
      {leaving ? (
        <Dialog
          title={t('lobby.closeTitle')}
          testId="close-lobby"
          onClose={() => {
            setLeaving(false);
          }}
        >
          <p className="text-center font-bold">{t('lobby.closeHelp')}</p>
          <div className="flex flex-wrap justify-center gap-2">
            <Button variant="danger" onClick={goHome}>
              {t('lobby.closeLobby')}
            </Button>
            <Button
              onClick={() => {
                setLeaving(false);
              }}
            >
              {t('lobby.stay')}
            </Button>
          </div>
        </Dialog>
      ) : null}
      {edited === undefined ? null : edited.seat === computer?.seat && session.role === 'host' ? (
        <Suspense fallback={null}>
          <OpponentDialog
            level={computer.level}
            session={session}
            onClose={() => {
              setEditing(null);
            }}
          />
        </Suspense>
      ) : (
        <SeatDialog
          key={edited.seat}
          seat={edited}
          lobby={lobby}
          session={session}
          onPaint={rememberPaint}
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
 * or any for the host; it lies over the row, so that the badges in it can be a button too. The tick is a checkbox in
 * the person's own row and only a picture in the others.
 */
function SeatRow({
  seat,
  isMe,
  computer,
  alone,
  online,
  onReady,
  onEdit,
}: {
  seat: LobbySeat;
  isMe: boolean;
  /** Which opponent sits here, when it is the computer. */
  computer: BotLevel | null;
  /** A game against the computer: nobody has to say they are ready. */
  alone: boolean;
  /** Others can take a free seat with the code of the room. */
  online: boolean;
  onReady?: (ready: boolean) => void;
  onEdit?: () => void;
}) {
  const id = useId();
  const [who, colour, chips, edit] = ['who', 'colour', 'chips', 'edit'].map((x) => `${id}-${x}`);
  if (!isTaken(seat))
    return (
      <div className="card-row seat">
        <span className="seat-ring" aria-hidden="true" />
        <span>
          {t(`seat.${seat.seat}`)}: {t(online ? 'online.waiting' : `lobby.state.${seat.state}`)}
        </span>
      </div>
    );
  // The button reads these out itself.
  const spoken = onEdit === undefined ? undefined : true;
  const person: ReactNode = (
    <>
      {seat.colour === null ? (
        <span className="seat-ring" aria-hidden="true" />
      ) : computer === null ? (
        <SeatBadge seat={colourIndex(seat.colour)} size={40} />
      ) : (
        // Its picture, with the shape and colour of its pieces in the corner.
        <span className="seat-computer">
          <Portrait level={computer} size={48} />
          <SeatBadge seat={colourIndex(seat.colour)} size={22} />
        </span>
      )}
      <div className="flex min-w-0 flex-col items-start gap-1">
        <span id={who} aria-hidden={spoken} className="flex w-full min-w-0 items-center gap-1">
          <span className="seat-name">{seat.name}</span>
          {isMe ? <span className="shrink-0 text-sm">({t('common.you')})</span> : null}
          {onEdit === undefined ? null : <Art name="chevron" size={14} />}
        </span>
        <span id={colour} aria-hidden={spoken} className="sr-only">
          {seat.colour === null
            ? t('colour.none')
            : paintName(paintOf({ colour: seat.colour, paint: seat.paint }))}
        </span>
        <span className="flex flex-wrap items-center gap-1 empty:hidden">
          {computer !== null || (seat.isHost && !alone) || seat.state !== 'connected' ? (
            <span id={chips} aria-hidden={spoken} className="contents">
              {computer === null ? null : <span className="chip px-2">{t('computer.chip')}</span>}
              {seat.isHost && !alone ? (
                <span className="chip chip-award px-2">{t('common.host')}</span>
              ) : null}
              {seat.state === 'connected' ? null : (
                <span className="chip text-bad">{t(`lobby.state.${seat.state}`)}</span>
              )}
            </span>
          ) : null}
          <SeatBadges name={seat.name} badges={seat.badges} mine={isMe} />
        </span>
      </div>
    </>
  );
  const tick = (
    <span className="ready-box" data-on={seat.ready} aria-hidden="true">
      {seat.ready ? <Art name="check" size={22} /> : null}
    </span>
  );
  return (
    <div className="card-row seat-row">
      <div className="seat relative isolate">
        {onEdit === undefined ? null : (
          <button
            type="button"
            className="absolute inset-0 z-1 rounded-xl"
            aria-haspopup="dialog"
            aria-labelledby={`${who} ${colour} ${chips} ${edit}`}
            onClick={onEdit}
          />
        )}
        {person}
        {onEdit === undefined ? null : (
          <span id={edit} aria-hidden="true" className="sr-only">
            {t(computer === null ? 'lobby.edit' : 'computer.change')}
          </span>
        )}
      </div>
      {alone ? null : onReady === undefined ? (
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
