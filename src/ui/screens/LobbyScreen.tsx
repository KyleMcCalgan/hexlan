import { useEffect, useRef, useState } from 'react';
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
import { Panel } from '../components/Panel';
import { closeMessage } from '../close-message';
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
      <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 p-6">
        <h1 className="text-2xl font-semibold">{t('lobby.title')}</h1>
        <p role="alert">
          {closeReason === null ? t('closed.host_lost') : closeMessage(closeReason)}
        </p>
        <Button variant="primary" large onClick={goHome}>
          {t('closed.home')}
        </Button>
      </main>
    );
  }

  if (lobby === null) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 p-6">
        <p role="status">{t('lobby.connecting')}</p>
        <Button onClick={goHome}>{t('common.cancel')}</Button>
      </main>
    );
  }

  if (preparing) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 p-6">
        <p role="status">{t('pair.preparing')}</p>
      </main>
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

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 p-6">
      <h1 className="text-2xl font-semibold">{t('lobby.title')}</h1>
      <p data-testid="rules-summary">
        {t('lobby.rulesSummary', {
          players: lobby.config.playerCount,
          target: lobby.config.victoryTarget,
        })}
      </p>
      {connection === 'unstable' ? <p role="status">{t('lobby.connection.unstable')}</p> : null}
      {connection === 'lost' ? <p role="alert">{t('lobby.connection.lost')}</p> : null}
      {rejection === null ? null : (
        <p role="alert">
          {t('reject.generic', { reason: rejection })}{' '}
          <Button
            variant="quiet"
            onClick={() => {
              session.clearRejection();
            }}
          >
            {t('common.cancel')}
          </Button>
        </p>
      )}
      {message === null ? null : <p role="alert">{message}</p>}

      <Panel title={t('lobby.seats')}>
        <ul className="flex flex-col gap-3" data-testid="seat-list">
          {lobby.seats.map((seat) => (
            <SeatRow
              key={`${seat.seat}:${seat.name}`}
              seat={seat}
              lobby={lobby}
              session={session}
              isMe={seat.seat === mySeat}
              editable={!started && (isHost || seat.seat === mySeat)}
            />
          ))}
        </ul>
      </Panel>

      {started && plan !== null ? (
        <Panel title={t('game.started')}>
          <p>{t('game.placeholder', { seed: plan.seed })}</p>
          <p>
            {t('game.order')}: {plan.seatOrder.map((s) => seatName(lobby, s)).join(', ')}
          </p>
        </Panel>
      ) : null}

      {!started ? (
        <>
          {session.role === 'host' ? (
            <Button
              large
              disabledReason={
                lobby.pairing.open
                  ? t('blocker.PAIRING_OPEN')
                  : lobby.seats.every((s) => s.state !== 'empty' && s.state !== 'reserved')
                    ? t('lobby.full')
                    : undefined
              }
              onClick={() => {
                void addPlayer();
              }}
            >
              {t('lobby.addPlayer')}
            </Button>
          ) : null}
          <Button
            onClick={() => {
              navigate('rules');
            }}
          >
            {isHost ? t('lobby.rules') : t('lobby.rulesView')}
          </Button>
          {me === undefined ? null : (
            <Button
              variant={me.ready ? 'secondary' : 'primary'}
              onClick={() => {
                void session.setReady(!me.ready);
              }}
            >
              {me.ready ? t('lobby.notReadyToggle') : t('lobby.readyToggle')}
            </Button>
          )}
          {session.role === 'host' ? (
            <>
              <Button
                variant="primary"
                large
                disabledReason={
                  blockers.length > 0
                    ? blockers.map((b) => blockerText(lobby, b)).join(' ')
                    : undefined
                }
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
                <ul data-testid="start-blockers" className="text-sm">
                  {blockers.map((b, i) => (
                    <li key={i}>{blockerText(lobby, b)}</li>
                  ))}
                </ul>
              ) : null}
            </>
          ) : null}
        </>
      ) : null}
      <Button variant="danger" onClick={goHome}>
        {isHost ? t('lobby.closeLobby') : t('lobby.leave')}
      </Button>
    </main>
  );
}

function SeatRow({
  seat,
  lobby,
  session,
  isMe,
  editable,
}: {
  seat: LobbySeat;
  lobby: LobbyState;
  session: ActiveSession;
  isMe: boolean;
  editable: boolean;
}) {
  const occupied = seat.state !== 'empty' && seat.state !== 'reserved';
  const [draft, setDraft] = useState(seat.name);

  const setName = () => {
    if (draft.trim() === '' || draft === seat.name) return;
    if (session.role === 'host') void session.setSeatProfile(seat.seat, { name: draft });
    else void session.setProfile({ name: draft });
  };
  const setColour = (colour: ColourId) => {
    if (session.role === 'host') void session.setSeatProfile(seat.seat, { colour });
    else void session.setProfile({ colour });
  };

  return (
    <li
      className="flex flex-col gap-1 border-b border-ink-900/10 pb-2"
      data-testid={`seat-${seat.seat}`}
    >
      <div className="font-bold">
        {t(`seat.${seat.seat}`)}
        {occupied ? `: ${seat.name}` : ''}
        {isMe ? ` (${t('common.you')})` : ''}
        {seat.isHost ? ` (${t('common.host')})` : ''}
      </div>
      <div>
        {t(`lobby.state.${seat.state}`)}
        {occupied ? `, ${seat.ready ? t('lobby.ready') : t('lobby.notReady')}` : ''}
      </div>
      {occupied && editable ? (
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex flex-col text-sm font-bold">
            {t('lobby.rename')}
            <input
              type="text"
              value={draft}
              maxLength={20}
              onChange={(event) => {
                setDraft(event.target.value);
              }}
              className="min-h-11 border border-ink-900/40 px-2 font-normal"
            />
          </label>
          <Button onClick={setName}>{t('lobby.setName')}</Button>
          <label className="flex flex-col text-sm font-bold">
            {t('lobby.colour')}
            <select
              value={seat.colour ?? ''}
              onChange={(event) => {
                setColour(event.target.value as ColourId);
              }}
              className="min-h-11 border border-ink-900/40 px-2 font-normal"
            >
              {seat.colour === null ? <option value="">{t('colour.none')}</option> : null}
              {COLOURS.map((c) => {
                const owner = lobby.seats.find((s) => s.colour === c && s.seat !== seat.seat);
                return (
                  <option key={c} value={c} disabled={owner !== undefined}>
                    {t(`colour.${c}`)}
                    {owner === undefined ? '' : ` (${owner.name})`}
                  </option>
                );
              })}
            </select>
          </label>
        </div>
      ) : occupied ? (
        <div>{seat.colour === null ? t('colour.none') : t(`colour.${seat.colour}`)}</div>
      ) : null}
      {session.role === 'host' && occupied && !seat.isHost && lobby.status === 'open' ? (
        <Button
          variant="danger"
          onClick={() => {
            void session.kick(seat.seat);
          }}
        >
          {t('lobby.kick')}
        </Button>
      ) : null}
    </li>
  );
}
