import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { ColourId, SeatId } from '@/engine';
import { t } from '@/i18n';
import type { LobbySeat, LobbyState, StartBlocker } from '@/protocol';
import type { PairingHandle } from '@/session';
import {
  useCapabilitiesStore,
  useScreenStore,
  useSessionStore,
  type ActiveSession,
} from '@/stores';
import { Button } from '../components/Button';
import { Dialog } from '../components/Dialog';
import { MenuPage, Waiting } from '../components/MenuPage';
import { TileChoice } from '../components/Options';
import { Art } from '../art';
import { SeatBadge } from '../board/SeatMarker';
import { closeMessage } from '../close-message';
import { colourIndex } from '../game/format';
import { useObservable } from '../hooks/use-observable';
import { PairingSheet } from './PairingSheet';

const COLOURS: ColourId[] = ['c1', 'c2', 'c3', 'c4'];

export function LobbyScreen() {
  const session = useSessionStore((s) => s.session);
  const navigate = useScreenStore((s) => s.navigate);
  useEffect(() => {
    if (session === null) navigate('home');
  }, [session, navigate]);
  if (session === null) return null;
  return <LobbyView session={session} />;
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
  const [pairing, setPairing] = useState<PairingHandle | null>(null);
  useEffect(() => {
    if (status === 'playing' || status === 'paused' || status === 'ended') navigate('game');
  }, [status, navigate]);
  const [message, setMessage] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [editing, setEditing] = useState<SeatId | null>(null);
  const scanner = useCapabilitiesStore((s) => s.scanner);
  const mounted = useRef(true);
  const openHandle = useRef<PairingHandle | null>(null);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      // A pairing whose screen is gone would block "Add player" until it expired.
      openHandle.current?.cancel();
    };
  }, []);

  const addPlayer = async () => {
    if (session.role !== 'host') return;
    setMessage(null);
    setPairing(null);
    setPreparing(true);
    const release = await scanner?.hold();
    try {
      const next = await session.addPlayer();
      if (!next.ok) {
        const reason = next.error.code === 'REFUSED' ? next.error.reason : next.error.code;
        setMessage(t('lobby.addFailed', { reason }));
      } else if (!mounted.current) next.handle.cancel();
      else {
        openHandle.current = next.handle;
        setPairing(next.handle);
      }
    } catch (e) {
      setMessage(t('lobby.addFailed', { reason: e instanceof Error ? e.message : String(e) }));
    } finally {
      release?.();
      setPreparing(false);
    }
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

  if (preparing) {
    return (
      <MenuPage title={t('pair.title')}>
        <Waiting>{t('pair.preparing')}</Waiting>
      </MenuPage>
    );
  }

  if (pairing !== null && session.role === 'host') {
    return (
      <PairingSheet
        handle={pairing}
        onClose={() => {
          setPairing(null);
        }}
        onRetry={() => {
          void addPlayer();
        }}
      />
    );
  }

  const me = lobby.seats.find((s) => s.seat === mySeat);
  const isHost = session.role === 'host';
  const blockers = session.role === 'host' ? session.startBlockers() : [];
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
          {me === undefined ? null : (
            <Button
              variant={me.ready ? 'secondary' : 'confirm'}
              large
              onClick={() => {
                void session.setReady(!me.ready);
              }}
            >
              {me.ready ? t('lobby.notReadyToggle') : t('lobby.readyToggle')}
            </Button>
          )}
          <div className="flex flex-col gap-1">
            <Button
              onClick={() => {
                navigate('rules');
              }}
            >
              {isHost ? t('lobby.rules') : t('lobby.rulesView')}
            </Button>
            <p data-testid="rules-summary" className="text-center text-sm text-ink-700">
              {t('lobby.rulesSummary', {
                players: lobby.config.playerCount,
                target: lobby.config.victoryTarget,
              })}
            </p>
          </div>
          {session.role === 'host' ? (
            <div className="flex flex-col gap-2">
              <Button
                variant="primary"
                large
                disabledReason={
                  blockers.length > 0
                    ? blockers.map((b) => blockerText(lobby, b)).join(' ')
                    : undefined
                }
                // The reasons are always listed under the button.
                onUnavailable={() => undefined}
                aria-describedby={blockers.length > 0 ? 'start-blockers' : undefined}
                onClick={() => {
                  void session.start().then((r) => {
                    if (!r.ok) {
                      const reason = r.error.code === 'REFUSED' ? r.error.reason : r.error.code;
                      setMessage(t('lobby.startFailed', { reason }));
                    }
                  });
                }}
              >
                {t('lobby.start')}
              </Button>
              {blockers.length > 0 ? (
                <ul
                  id="start-blockers"
                  data-testid="start-blockers"
                  className="text-center text-sm font-bold"
                >
                  {blockers.map((b, i) => (
                    <li key={i}>{blockerText(lobby, b)}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
        </>
      ) : null}
      <Button variant="danger" onClick={goHome}>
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

/** One seat. It is a button where the person may change it: their own, or any for the host. */
function SeatRow({ seat, isMe, onEdit }: { seat: LobbySeat; isMe: boolean; onEdit?: () => void }) {
  const content: ReactNode = isTaken(seat) ? (
    <>
      {seat.colour === null ? (
        <span className="seat-ring" aria-hidden="true" />
      ) : (
        <SeatBadge seat={colourIndex(seat.colour)} size={40} />
      )}
      <span className="flex min-w-0 grow flex-col items-start gap-1">
        <span className="flex w-full min-w-0 items-baseline gap-1">
          <span className="seat-name">{seat.name}</span>
          {isMe ? <span className="shrink-0 text-sm">({t('common.you')})</span> : null}
        </span>
        <span className="sr-only">
          {seat.colour === null ? t('colour.none') : t(`colour.${seat.colour}`)}
        </span>
        <span className="flex flex-wrap gap-1">
          <span className={`chip ${seat.ready ? 'chip-ready' : ''}`}>
            {seat.ready ? <Art name="check" size={16} /> : <span className="chip-dot" />}
            {seat.ready ? t('lobby.ready') : t('lobby.notReady')}
          </span>
          {seat.state === 'connected' ? null : (
            <span className="chip text-bad">{t(`lobby.state.${seat.state}`)}</span>
          )}
        </span>
      </span>
      {seat.isHost ? <span className="chip chip-award px-2">{t('common.host')}</span> : null}
      {onEdit === undefined ? null : (
        <>
          <span className="sr-only">{t('lobby.edit')}</span>
          <Art name="chevron" size={18} />
        </>
      )}
    </>
  ) : (
    <>
      <span className="seat-ring" aria-hidden="true" />
      <span>
        {t(`seat.${seat.seat}`)}: {t(`lobby.state.${seat.state}`)}
      </span>
    </>
  );
  return onEdit === undefined ? (
    <div className="card-row seat">{content}</div>
  ) : (
    <button type="button" className="card-row seat" aria-haspopup="dialog" onClick={onEdit}>
      {content}
    </button>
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
  const change = async (patch: { name?: string; colour?: ColourId }): Promise<boolean> => {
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
    if (draft === seat.name || (await change({ name: draft }))) onClose();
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
        value={seat.colour}
        tileWidth={120}
        tiles={COLOURS.map((c) => {
          const owner = lobby.seats.find((s) => s.colour === c && s.seat !== seat.seat);
          return {
            value: c,
            text: t(`colour.${c}`) + (owner === undefined ? '' : ` (${owner.name})`),
            icon: <SeatBadge seat={colourIndex(c)} size={28} />,
            disabled: owner !== undefined,
          };
        })}
        onChange={(c) => {
          void change({ colour: c as ColourId });
        }}
      />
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
