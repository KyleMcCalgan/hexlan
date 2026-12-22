import { useEffect, useState } from 'react';
import type { Action, GameHints, GameView, SeatId } from '@/engine';
import { t } from '@/i18n';
import type { PairingHandle } from '@/session';
import { useScreenStore, useSessionStore, type ActiveSession } from '@/stores';
import { TerrainDefs } from '../board/TerrainDefs';
import { Button } from '../components/Button';
import { Panel } from '../components/Panel';
import { closeMessage } from '../close-message';
import { Board, type PlaceMode } from '../game/Board';
import { BoardList } from '../game/BoardList';
import { DevCardPanel } from '../game/DevCardPanel';
import { DiscardPanel } from '../game/DiscardPanel';
import { EventLog } from '../game/EventLog';
import { BankPanel, HandPanel } from '../game/HandPanel';
import { PlayersPanel } from '../game/PlayersPanel';
import { EndPanel, PausePanel } from '../game/StatusPanels';
import { StealPanel } from '../game/StealPanel';
import { TradePanel } from '../game/TradePanel';
import { reasonText, seatName } from '../game/format';
import { useObservable } from '../hooks/use-observable';
import { PairingSheet } from './PairingSheet';

export function GameScreen() {
  const session = useSessionStore((s) => s.session);
  const navigate = useScreenStore((s) => s.navigate);
  useEffect(() => {
    if (session === null) navigate('home');
  }, [session, navigate]);
  if (session === null) return null;
  return <GameBody session={session} />;
}

type SheetId = 'trade' | 'cards' | 'players' | 'log';
const SHEETS: readonly SheetId[] = ['trade', 'cards', 'players', 'log'];

function prompt(view: GameView, hints: GameHints): string {
  const t0 = view.turn;
  const names = (ids: readonly SeatId[]) => ids.map((s) => seatName(view, s)).join(', ');
  if (t0.phase === 'GAME_OVER') return '';
  if (t0.phase === 'DISCARD') {
    return hints.discardOwed > 0
      ? t('prompt.discard', { count: hints.discardOwed })
      : t('prompt.waitingDiscard', { names: names(hints.waitingFor) });
  }
  if (!hints.myTurn) return t('prompt.waiting', { names: names(hints.waitingFor) });
  switch (t0.phase) {
    case 'SETUP':
      return t(t0.setupStep?.expecting === 'road' ? 'prompt.setupRoad' : 'prompt.setupSettlement');
    case 'PRE_ROLL':
      return t('prompt.roll');
    case 'ROBBER_MOVE':
      return t('prompt.robber');
    case 'ROBBER_STEAL':
      return t('prompt.steal');
    case 'MAIN':
      return t0.freeRoadsLeft > 0
        ? t('prompt.freeRoad', { count: t0.freeRoadsLeft })
        : t('prompt.main');
    default:
      return '';
  }
}

function GameBody({ session }: { session: ActiveSession }) {
  const navigate = useScreenStore((s) => s.navigate);
  const discard = useSessionStore((s) => s.discard);
  const rejoin = useSessionStore((s) => s.rejoin);
  const view = useObservable(session.game);
  const hints = useObservable(session.hints);
  const events = useObservable(session.events);
  const status = useObservable(session.status);
  const paused = useObservable(session.pausedSeats);
  const closeReason = useObservable(session.closeReason);
  const [message, setMessage] = useState<string | null>(null);
  const [chosen, setChosen] = useState<PlaceMode>(null);
  const [showList, setShowList] = useState(false);
  const [pairing, setPairing] = useState<PairingHandle | null>(null);
  const [panel, setPanel] = useState<SheetId | null>(null);
  const [seenOffer, setSeenOffer] = useState<string | null>(null);

  const goHome = () => {
    discard();
    navigate('home');
  };

  if (status === 'closed') {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 p-6">
        <h1 className="text-2xl font-semibold">{t('game.title')}</h1>
        <p role="alert">
          {closeReason === null ? t('game.connectionLost') : closeMessage(closeReason)}
        </p>
        {rejoin !== null && session.role === 'client' ? (
          <Button
            variant="primary"
            large
            onClick={() => {
              discard();
              navigate('join');
            }}
          >
            {t('rejoin.button')}
          </Button>
        ) : null}
        <Button onClick={goHome}>{t('closed.home')}</Button>
      </main>
    );
  }
  if (view === null || hints === null) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 p-6">
        <p role="status">{t('game.starting')}</p>
        <Button onClick={goHome}>{t('game.leave')}</Button>
      </main>
    );
  }

  if (pairing !== null && session.role === 'host') {
    const retry = async () => {
      const next = await session.reconnectSeat(pairing.seat);
      setPairing(next.ok ? next.handle : null);
    };
    return (
      <PairingSheet
        handle={pairing}
        onClose={() => {
          setPairing(null);
        }}
        onRetry={() => {
          void retry();
        }}
      />
    );
  }

  const phase = view.turn.phase;
  const auto: PlaceMode =
    phase === 'SETUP'
      ? hints.settlementVertices.length > 0
        ? 'settlement'
        : 'road'
      : hints.robberHexes.length > 0
        ? 'robber'
        : hints.placingFreeRoad
          ? 'road'
          : null;
  const mode: PlaceMode = auto ?? (phase === 'MAIN' && hints.myTurn ? chosen : null);

  const run = (action: Action) => {
    void session.act(action).then((r) => {
      setMessage(r.ok ? null : reasonText(r.reason));
      if (r.ok) setChosen(null);
    });
  };
  const onVertex = (id: string) => {
    if (mode === 'settlement')
      run(
        phase === 'SETUP'
          ? { type: 'SETUP_PLACE_SETTLEMENT', vertex: id }
          : { type: 'BUILD_SETTLEMENT', vertex: id },
      );
    else if (mode === 'city') run({ type: 'BUILD_CITY', vertex: id });
  };
  const onEdge = (id: string) => {
    if (mode === 'road')
      run(
        phase === 'SETUP'
          ? { type: 'SETUP_PLACE_ROAD', edge: id }
          : { type: 'BUILD_ROAD', edge: id },
      );
  };
  const onHex = (id: string) => {
    if (mode === 'robber') run({ type: 'MOVE_ROBBER', hex: id });
  };

  const main = phase === 'MAIN' && hints.myTurn && !hints.placingFreeRoad;
  const pick = (m: PlaceMode) => (
    <Button
      variant={chosen === m ? 'primary' : 'secondary'}
      disabledReason={
        !main
          ? t('act.need.turn')
          : (m === 'road'
                ? hints.roadEdges
                : m === 'settlement'
                  ? hints.settlementVertices
                  : hints.cityVertices
              ).length === 0
            ? t('act.need.cards')
            : undefined
      }
      onClick={() => {
        setChosen(chosen === m ? null : m);
      }}
    >
      {t(
        m === 'road'
          ? 'act.buildRoad'
          : m === 'settlement'
            ? 'act.buildSettlement'
            : 'act.buildCity',
      )}
    </Button>
  );

  // An offer made to this player opens the trade panel by itself, until they close it.
  const offer = view.pendingTrade;
  const offerForMe =
    offer !== null && hints.seat !== null && offer.to.includes(hints.seat) ? offer.id : null;
  const sheet: SheetId | null =
    panel ?? (offerForMe !== null && offerForMe !== seenOffer ? 'trade' : null);
  const closeSheet = () => {
    setPanel(null);
    setSeenOffer(offerForMe);
  };
  const playCard = (action: Action) => {
    closeSheet();
    run(action);
  };

  const last = view.turn.lastRoll;
  const hostCtl = session.role === 'host' ? session : null;

  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col gap-3 px-3 pt-3" data-testid="game">
      <TerrainDefs />
      <h1 className="sr-only">{t('game.title')}</h1>
      <Panel>
        <p className="font-bold" data-testid="turn-line">
          {t('game.turn', {
            turn: view.turn.turnNumber,
            name: seatName(view, view.turn.activeSeat),
          })}
        </p>
        {last === null ? null : (
          <p data-testid="last-roll">
            {t('game.lastRoll', { a: last[0], b: last[1], total: last[0] + last[1] })}
          </p>
        )}
        <p role="status" data-testid="prompt">
          {prompt(view, hints)}
        </p>
        {mode !== null && phase === 'MAIN' && !hints.placingFreeRoad ? (
          <p>{t(`prompt.placing.${mode === 'robber' ? 'road' : mode}`)}</p>
        ) : null}
        {message === null ? null : (
          <p role="alert" data-testid="message">
            {message}
          </p>
        )}
        {status === 'ended' && closeReason !== null ? <p>{closeMessage(closeReason)}</p> : null}
      </Panel>

      <PausePanel
        view={view}
        paused={paused}
        onReconnect={
          hostCtl === null
            ? null
            : (seat) => {
                void hostCtl.reconnectSeat(seat).then((r) => {
                  if (r.ok) setPairing(r.handle);
                  else setMessage(reasonText('NOT_PLAYING'));
                });
              }
        }
      />
      <EndPanel view={view} onHome={goHome} />
      <DiscardPanel view={view} hints={hints} run={run} />
      <StealPanel view={view} hints={hints} run={run} />

      <Board
        view={view}
        hints={hints}
        mode={mode}
        onVertex={onVertex}
        onEdge={onEdge}
        onHex={onHex}
      />
      <HandPanel view={view} />
      <Button
        variant="quiet"
        onClick={() => {
          setShowList((v) => !v);
        }}
      >
        {t('board.listToggle')}
      </Button>
      {showList ? <BoardList view={view} /> : null}

      <div className="sticky bottom-0 z-10 -mx-3 mt-auto flex flex-col gap-2 border-t border-ink-900/30 bg-paper-50 p-2">
        {sheet === null ? null : (
          <div className="flex max-h-[55dvh] flex-col gap-2 overflow-y-auto" data-testid="sheet">
            <Button onClick={closeSheet}>{t('bar.close')}</Button>
            {sheet === 'trade' ? <TradePanel view={view} hints={hints} run={run} /> : null}
            {sheet === 'cards' ? <DevCardPanel view={view} hints={hints} run={playCard} /> : null}
            {sheet === 'players' ? (
              <>
                <PlayersPanel view={view} offline={paused} />
                <BankPanel view={view} />
                <Button variant="danger" onClick={goHome}>
                  {session.role === 'host' ? t('lobby.closeLobby') : t('game.leave')}
                </Button>
              </>
            ) : null}
            {sheet === 'log' ? <EventLog view={view} events={events} /> : null}
          </div>
        )}
        <div className="grid grid-cols-3 gap-2" data-testid="actions">
          <Button
            variant="primary"
            large
            disabledReason={hints.canRoll ? undefined : t('act.need.turn')}
            onClick={() => {
              run({ type: 'ROLL_DICE' });
            }}
          >
            {t('act.roll')}
          </Button>
          {pick('road')}
          {pick('settlement')}
          {pick('city')}
          <Button
            disabledReason={hints.canBuyDevCard ? undefined : t('act.need.cards')}
            onClick={() => {
              run({ type: 'BUY_DEV_CARD' });
            }}
          >
            {t('act.buyDev')}
          </Button>
          <Button
            variant="primary"
            disabledReason={hints.canEndTurn ? undefined : t('act.need.turn')}
            onClick={() => {
              run({ type: 'END_TURN' });
            }}
          >
            {t('act.endTurn')}
          </Button>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {SHEETS.map((id) => (
            <Button
              key={id}
              variant={sheet === id ? 'primary' : 'secondary'}
              aria-pressed={sheet === id}
              onClick={() => {
                if (sheet === id) closeSheet();
                else setPanel(id);
              }}
            >
              {t(`bar.${id}`)}
            </Button>
          ))}
        </div>
      </div>
    </main>
  );
}
