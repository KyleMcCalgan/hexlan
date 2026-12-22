import { useEffect, useMemo, useState } from 'react';
import type { Action } from '@/engine';
import { t } from '@/i18n';
import { COSTS, type PairingHandle } from '@/session';
import { useScreenStore, useSessionStore, type ActiveSession } from '@/stores';
import { Art, Die } from '../art';
import { TerrainDefs } from '../board/TerrainDefs';
import { Button } from '../components/Button';
import { Dialog } from '../components/Dialog';
import { closeMessage } from '../close-message';
import { Board } from '../game/Board';
import { Board3D } from '../game/Board3D';
import { BoardList } from '../game/BoardList';
import { BuildPanel } from '../game/BuildPanel';
import { DevCardPanel } from '../game/DevCardPanel';
import { DiscardPanel } from '../game/DiscardPanel';
import { EventLog } from '../game/EventLog';
import { BankPanel } from '../game/BankPanel';
import { CardStack, OpponentPills, ResourceTokens, RollResult, TurnRibbon } from '../game/Hud';
import { PlayersPanel } from '../game/PlayersPanel';
import { EndPanel, PausePanel } from '../game/StatusPanels';
import { PlaceCallout } from '../game/PlaceCallout';
import { StealPanel } from '../game/StealPanel';
import { TradePanel } from '../game/TradePanel';
import { reasonText, seatName } from '../game/format';
import { targetsFor, type Placeable, type PlaceMode, type Target } from '../game/targets';
import { waitingText } from '../game/turn-text';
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

type PanelId = 'menu' | 'build' | 'trade' | 'cards' | 'players' | 'log' | 'list';

/** A passing message above the buttons: a refusal, or why a button is unavailable. */
interface Note {
  text: string;
  kind: 'error' | 'hint';
}
const NOTE_MS = 4000;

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
  const [note, setNote] = useState<Note | null>(null);
  const [chosen, setChosen] = useState<Placeable | null>(null);
  /** The spot that was tapped, and whether its piece is on its way to the host. */
  const [preview, setPreview] = useState<{ target: Target; sent: boolean } | null>(null);
  const [flat, setFlat] = useState(false);
  const [no3D, setNo3D] = useState(false);
  const [pairing, setPairing] = useState<PairingHandle | null>(null);
  const [panel, setPanel] = useState<PanelId | null>(null);
  const [seenOffer, setSeenOffer] = useState<string | null>(null);
  useEffect(() => {
    if (note === null) return;
    const timer = window.setTimeout(() => {
      setNote(null);
    }, NOTE_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [note]);
  // Hooks come before the early returns below, so the placing mode is worked out here.
  const phase = view?.turn.phase;
  const auto: PlaceMode =
    hints === null
      ? null
      : phase === 'SETUP'
        ? hints.settlementVertices.length > 0
          ? 'settlement'
          : 'road'
        : hints.robberHexes.length > 0
          ? 'robber'
          : hints.placingFreeRoad
            ? 'road'
            : null;
  const mode: PlaceMode =
    auto ?? (phase === 'MAIN' && hints?.myTurn === true ? (chosen ?? 'any') : null);
  const targets = useMemo(
    () => (view === null || hints === null ? [] : targetsFor(view, hints, mode)),
    [view, hints, mode],
  );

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

  const act = async (action: Action) => {
    const r = await session.act(action);
    setNote(r.ok ? null : { kind: 'error', text: reasonText(r.reason) });
    if (r.ok) setChosen(null);
  };
  const run = (action: Action) => {
    void act(action);
  };
  const hint = (text: string) => {
    setNote({ kind: 'hint', text });
  };
  // A preview lasts only as long as its spot is legal: another turn or a lost card takes it away.
  const previewed =
    targets.find((x) => x.id === preview?.target.id && x.piece === preview.target.piece) ?? null;
  const pick = (target: Target | null) => {
    if (preview?.sent === true) return;
    if (target?.piece === 'robber') run({ type: 'MOVE_ROBBER', hex: target.id });
    else setPreview(target === null ? null : { target, sent: false });
  };
  const place = ({ piece, id }: Target) => {
    const setup = phase === 'SETUP';
    const action: Action | null =
      piece === 'settlement'
        ? { type: setup ? 'SETUP_PLACE_SETTLEMENT' : 'BUILD_SETTLEMENT', vertex: id }
        : piece === 'city'
          ? { type: 'BUILD_CITY', vertex: id }
          : piece === 'road'
            ? { type: setup ? 'SETUP_PLACE_ROAD' : 'BUILD_ROAD', edge: id }
            : null;
    if (action === null) return;
    // The preview stays until the host has answered, so the piece does not blink.
    setPreview((p) => (p === null ? null : { ...p, sent: true }));
    void act(action).then(() => {
      setPreview(null);
    });
  };

  // An offer made to this player opens the trade panel by itself, until they close it.
  const offer = view.pendingTrade;
  const offerForMe =
    offer !== null && hints.seat !== null && offer.to.includes(hints.seat) ? offer.id : null;
  const open = (id: PanelId) => () => {
    setNote(null);
    setPreview(null);
    setPanel(id);
  };
  const closePanel = () => {
    setPanel(null);
    setSeenOffer(offerForMe);
  };
  const thenClose = (action: Action) => {
    closePanel();
    run(action);
  };

  const over = phase === 'GAME_OVER';
  const canAct = phase === 'MAIN' && hints.myTurn && !hints.placingFreeRoad;
  const notNow = canAct
    ? undefined
    : hints.canRoll
      ? t('hud.rollFirst')
      : hints.myTurn
        ? t('reason.WRONG_PHASE')
        : t('act.need.turn');
  const placing = canAct && chosen !== null;
  const paying = phase === 'MAIN' && !hints.placingFreeRoad;
  const waiting = waitingText(view, hints);
  const hostCtl = session.role === 'host' ? session : null;

  // One dialog at a time. What the player opened comes first, so the menu can be reached while the game is paused.
  const infoPanel =
    panel === 'menu' || panel === 'players' || panel === 'log' || panel === 'list' ? panel : null;
  const dialog =
    infoPanel ??
    (paused.length > 0
      ? 'pause'
      : over
        ? 'end'
        : hints.discardOwed > 0
          ? 'discard'
          : hints.stealTargets.length > 0
            ? 'steal'
            : (panel ?? (offerForMe !== null && offerForMe !== seenOffer ? 'trade' : null)));

  return (
    <main className="game sea" data-testid="game">
      <TerrainDefs />
      <h1 className="sr-only">{t('game.title')}</h1>
      <div className="turn-phone h-full flex-col items-center justify-center gap-4 p-8 text-center text-cream-50">
        <Art name="turnPhone" size={120} />
        <p className="font-display text-2xl">{t('turnPhone.title')}</p>
        <p>{t('turnPhone.help')}</p>
      </div>

      <div className="game-play absolute inset-0">
        {flat || no3D ? (
          <div className="flat-board">
            <Board view={view} targets={targets} chosen={previewed} onPick={pick} />
          </div>
        ) : (
          <Board3D
            key={view.seed}
            view={view}
            targets={targets}
            chosen={previewed}
            onPick={pick}
            onFail={() => {
              setNo3D(true);
            }}
          />
        )}

        <RollResult view={view} />
        <div className="ui-scale pointer-events-none absolute inset-0 *:pointer-events-auto">
          <div className="absolute top-(--safe-t) bottom-(--safe-b) left-(--safe-l) flex flex-col justify-between">
            <button
              type="button"
              className="btn btn-round size-12"
              aria-label={t('menu.title')}
              data-board-avoid=""
              onClick={open('menu')}
            >
              <Art name="menu" size={28} />
            </button>
            <ResourceTokens view={view} />
            <CardStack view={view} hints={hints} onOpen={open('cards')} />
          </div>

          <button
            type="button"
            className="pill absolute top-[calc(var(--safe-t)+4px)] left-[calc(var(--safe-l)+56px)] h-10 gap-1 px-2 after:absolute after:-inset-1.5"
            data-board-avoid=""
            data-testid="my-points"
            onClick={open('players')}
          >
            <Art name="star" size={18} />
            <span className="sr-only">{t('hud.myPoints')}</span>
            <span className="tabular-nums">{view.me?.totalVp ?? 0}</span>
          </button>

          <div className="pointer-events-none! absolute top-[calc(var(--safe-t)-6px)] right-[calc(var(--safe-r)+152px)] left-[calc(var(--safe-l)+118px)]">
            <TurnRibbon view={view} hints={hints} />
          </div>

          <div className="absolute top-(--safe-t) right-(--safe-r)">
            <OpponentPills view={view} offline={paused} onOpen={open('players')} />
          </div>

          <div
            className={`absolute right-(--safe-r) bottom-(--safe-b) flex items-end gap-1.5 ${dialog !== null || phase === 'SETUP' || over ? 'invisible' : ''}`}
            data-board-avoid=""
            data-testid="actions"
          >
            {placing ? (
              <Button
                variant="danger"
                className="h-15 w-[126px]"
                onClick={() => {
                  setChosen(null);
                  setPreview(null);
                }}
              >
                {t('act.cancel')}
              </Button>
            ) : (
              <>
                <Button
                  round
                  disabledReason={offerForMe === null ? notNow : undefined}
                  onUnavailable={hint}
                  onClick={open('trade')}
                >
                  <Art name="trade" size={28} />
                  {t('bar.trade')}
                </Button>
                <Button round disabledReason={notNow} onUnavailable={hint} onClick={open('build')}>
                  <Art name="build" size={28} />
                  {t('bar.build')}
                </Button>
              </>
            )}
            {hints.canRoll ? (
              <Button
                variant="primary"
                className="h-16 w-24 flex-col gap-0 text-base"
                onClick={() => {
                  run({ type: 'ROLL_DICE' });
                }}
              >
                <span className="flex">
                  <Die value={5} size={24} turn={-8} />
                  <Die value={3} size={24} turn={8} />
                </span>
                {t('act.roll')}
              </Button>
            ) : (
              <Button
                variant="primary"
                className="h-16 w-24 text-lg"
                disabledReason={
                  !hints.canEndTurn
                    ? (notNow ?? t('act.need.turn'))
                    : placing
                      ? t('hud.placeFirst')
                      : undefined
                }
                onUnavailable={hint}
                onClick={() => {
                  setPreview(null);
                  run({ type: 'END_TURN' });
                }}
              >
                {t('act.endTurn')}
              </Button>
            )}
          </div>

          <div className="pointer-events-none! absolute right-(--safe-r) bottom-[calc(var(--safe-b)+74px)] flex w-56 flex-col items-end gap-1.5 text-right">
            {status === 'ended' && closeReason !== null ? (
              <p className="bubble">{closeMessage(closeReason)}</p>
            ) : null}
            {placing && previewed === null ? (
              <p className="bubble">{t(`prompt.placing.${chosen}`)}</p>
            ) : null}
            {note === null ? (
              waiting === null ? null : (
                <p className="bubble">{waiting}</p>
              )
            ) : (
              <p
                className="bubble"
                role={note.kind === 'error' ? 'alert' : 'status'}
                data-testid="message"
              >
                {note.text}
              </p>
            )}
          </div>
        </div>
      </div>

      {previewed !== null &&
      previewed.piece !== 'robber' &&
      preview?.sent === false &&
      dialog === null ? (
        <div className="game-play">
          <PlaceCallout
            key={previewed.id}
            label={t(
              paying
                ? `build.do.${previewed.piece}`
                : `place.${previewed.piece === 'road' ? 'road' : 'settlement'}`,
            )}
            cost={paying ? COSTS[previewed.piece] : null}
            onConfirm={() => {
              place(previewed);
            }}
            onCancel={() => {
              setPreview(null);
            }}
          />
        </div>
      ) : null}

      {dialog === 'menu' ? (
        <Dialog game title={t('menu.title')} onClose={closePanel} testId="menu">
          <div className="grid grid-cols-2 gap-2 *:w-full">
            <Button variant="primary" onClick={closePanel}>
              {t('menu.resume')}
            </Button>
            <Button onClick={open('players')}>{t('bar.players')}</Button>
            <Button
              onClick={() => {
                navigate('rules');
              }}
            >
              {t('menu.rules')}
            </Button>
            <Button onClick={open('log')}>{t('bar.log')}</Button>
            <Button onClick={open('list')}>{t('menu.boardText')}</Button>
            <Button
              disabledReason={no3D ? t('menu.no3D') : undefined}
              onClick={() => {
                setFlat((v) => !v);
                closePanel();
              }}
            >
              {t(flat || no3D ? 'menu.board3D' : 'menu.boardFlat')}
            </Button>
          </div>
          <Button variant="danger" onClick={goHome}>
            {session.role === 'host' ? t('game.close') : t('game.leave')}
          </Button>
        </Dialog>
      ) : null}
      {dialog === 'players' ? (
        <Dialog game wide title={t('players.title')} onClose={closePanel}>
          <p className="font-bold" data-testid="turn-line">
            {t('game.turn', {
              turn: view.turn.turnNumber,
              name: seatName(view, view.turn.activeSeat),
            })}
          </p>
          <PlayersPanel view={view} offline={paused} />
          <BankPanel view={view} />
        </Dialog>
      ) : null}
      {dialog === 'log' ? (
        <Dialog game title={t('log.title')} onClose={closePanel}>
          <EventLog view={view} events={events} />
        </Dialog>
      ) : null}
      {dialog === 'list' ? (
        <Dialog game title={t('board.listTitle')} onClose={closePanel}>
          <BoardList view={view} />
        </Dialog>
      ) : null}
      {dialog === 'pause' ? (
        <Dialog game title={t('pause.title')}>
          <PausePanel
            view={view}
            paused={paused}
            onMenu={open('menu')}
            onReconnect={
              hostCtl === null
                ? null
                : (seat) => {
                    void hostCtl.reconnectSeat(seat).then((r) => {
                      if (r.ok) setPairing(r.handle);
                      else setNote({ kind: 'error', text: reasonText('NOT_PLAYING') });
                    });
                  }
            }
          />
        </Dialog>
      ) : null}
      {dialog === 'end' ? (
        <Dialog game title={t('end.title')}>
          <EndPanel view={view} onHome={goHome} />
        </Dialog>
      ) : null}
      {dialog === 'discard' ? (
        <Dialog game title={t('discard.title')}>
          <DiscardPanel view={view} hints={hints} run={run} />
        </Dialog>
      ) : null}
      {dialog === 'steal' ? (
        <Dialog game title={t('steal.title')}>
          <StealPanel view={view} hints={hints} run={run} />
        </Dialog>
      ) : null}
      {dialog === 'build' ? (
        <Dialog game title={t('build.title')} onClose={closePanel}>
          <BuildPanel
            view={view}
            hints={hints}
            onBuild={(piece) => {
              setChosen(piece);
              closePanel();
            }}
            onBuy={() => {
              thenClose({ type: 'BUY_DEV_CARD' });
            }}
          />
        </Dialog>
      ) : null}
      {dialog === 'trade' ? (
        <Dialog game title={t('trade.title')} onClose={closePanel}>
          <TradePanel view={view} hints={hints} run={run} />
          {note?.kind === 'error' ? <p role="alert">{note.text}</p> : null}
        </Dialog>
      ) : null}
      {dialog === 'cards' ? (
        <Dialog game title={t('dev.title')} onClose={closePanel}>
          <DevCardPanel view={view} hints={hints} run={thenClose} />
        </Dialog>
      ) : null}
    </main>
  );
}
