import { useEffect, useMemo, useState } from 'react';
import type { Action, Resource } from '@/engine';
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
import { DiceRoll } from '../game/DiceRoll';
import { DiscardPanel, DiscardWait } from '../game/DiscardPanel';
import { EventLog } from '../game/EventLog';
import { Flights } from '../game/Flights';
import type { LitTile } from '../game/LitHex';
import { BankPanel } from '../game/BankPanel';
import { CardStack, OpponentPills, ResourceTokens, TurnRibbon } from '../game/Hud';
import { PlayersPanel } from '../game/PlayersPanel';
import { EndPanel, PausePanel } from '../game/StatusPanels';
import { PlaceCallout } from '../game/PlaceCallout';
import { StealPanel, StolenCard } from '../game/StealPanel';
import { OfferCard } from '../game/OfferCard';
import { TradePanel } from '../game/TradePanel';
import { bundleText, reasonText, seatName } from '../game/format';
import { arrived, inTheAir } from '../game/show';
import { targetsFor, type Placeable, type PlaceMode, type Target } from '../game/targets';
import { robberText, rolledText, waitingText } from '../game/turn-text';
import { isMyTrade, newsText } from '../game/trade';
import { useShow } from '../game/use-show';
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
  /** A roll or a trade is on its way to the host: a second tap must not send another. */
  const [asked, setAsked] = useState(false);
  const [flat, setFlat] = useState(false);
  const [no3D, setNo3D] = useState(false);
  const [pairing, setPairing] = useState<PairingHandle | null>(null);
  const [panel, setPanel] = useState<PanelId | null>(null);
  useEffect(() => {
    if (note === null) return;
    const timer = window.setTimeout(() => {
      setNote(null);
    }, NOTE_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [note]);
  const { show, rolling, flying, landed, news, skip } = useShow(events, view);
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
  // Nothing on the board may give the roll away while the dice are still moving.
  const mode: PlaceMode = rolling
    ? null
    : (auto ?? (phase === 'MAIN' && hints?.myTurn === true ? (chosen ?? 'any') : null));
  const targets = useMemo(
    () => (view === null || hints === null ? [] : targetsFor(view, hints, mode)),
    [view, hints, mode],
  );

  const lit = useMemo((): LitTile[] => {
    if (mode === 'robber')
      return targets.map(({ id }) => ({
        id,
        look: id === preview?.target.id ? 'chosen' : 'choice',
      }));
    if (rolling || show === null) return [];
    return show.lit.map((id) => ({ id, look: show.kind === 'robber' ? 'robber' : 'gain' }));
  }, [mode, targets, preview, rolling, show]);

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
    return r.ok;
  };
  /** For what must not happen twice when somebody taps twice. */
  const once = async (action: Action) => {
    if (asked) return false;
    setAsked(true);
    const ok = await act(action);
    setAsked(false);
    return ok;
  };
  const run = (action: Action) => {
    void act(action);
  };
  /** A finished trade closes the dialog, so the player sees their cards change. */
  const trade = (action: Action) => {
    void once(action).then((ok) => {
      if (ok && (action.type === 'BANK_TRADE' || action.type === 'CONFIRM_TRADE')) setPanel(null);
    });
  };
  const hint = (text: string) => {
    setNote({ kind: 'hint', text });
  };
  // A preview lasts only as long as its spot is legal: another turn or a lost card takes it away.
  const previewed =
    targets.find((x) => x.id === preview?.target.id && x.piece === preview.target.piece) ?? null;
  const pick = (target: Target | null) => {
    if (preview?.sent === true) return;
    setPreview(target === null ? null : { target, sent: false });
  };
  const place = ({ piece, id }: Target) => {
    const setup = phase === 'SETUP';
    const action: Action =
      piece === 'settlement'
        ? { type: setup ? 'SETUP_PLACE_SETTLEMENT' : 'BUILD_SETTLEMENT', vertex: id }
        : piece === 'city'
          ? { type: 'BUILD_CITY', vertex: id }
          : piece === 'road'
            ? { type: setup ? 'SETUP_PLACE_ROAD' : 'BUILD_ROAD', edge: id }
            : { type: 'MOVE_ROBBER', hex: id };
    // The preview stays until the host has answered, so the piece does not blink.
    setPreview((p) => (p === null ? null : { ...p, sent: true }));
    void act(action).then(() => {
      setPreview(null);
    });
  };

  const me = hints.seat;
  const offer = view.pendingTrade;
  const myOffer = offer?.from === me ? offer : null;
  const open = (id: PanelId) => () => {
    setNote(null);
    setPreview(null);
    setPanel(id);
  };
  const closePanel = () => {
    setPanel(null);
  };
  const thenClose = (action: Action) => {
    closePanel();
    run(action);
  };

  const over = phase === 'GAME_OVER';
  const canAct = phase === 'MAIN' && hints.myTurn && !hints.placingFreeRoad && !rolling;
  const notNow = canAct
    ? undefined
    : rolling && hints.myTurn
      ? t('hud.diceFirst')
      : hints.canRoll
        ? t('hud.rollFirst')
        : hints.myTurn
          ? t('reason.WRONG_PHASE')
          : t('act.need.turn');
  const placing = canAct && chosen !== null;
  const paying = phase === 'MAIN' && !hints.placingFreeRoad;
  const discardWait = phase === 'DISCARD' && hints.discardOwed === 0 && !rolling;
  const waiting = discardWait ? null : waitingText(view, hints);
  // The cards themselves are pictures; this says the same for a screen reader.
  const received: Partial<Record<Resource, number>> = {};
  if (show?.steal === null && !rolling)
    for (const f of show.flights)
      if (f.seat === view.forSeat && f.resource !== null)
        received[f.resource] = (received[f.resource] ?? 0) + 1;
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
        : hints.discardOwed > 0 && !rolling
          ? 'discard'
          : hints.stealTargets.length > 0
            ? 'steal'
            : panel);
  /** An offer to this player that is still open for them; it has a card beside the board. */
  const offerToMe =
    offer !== null &&
    me !== null &&
    offer.to.includes(me) &&
    offer.responses[me] !== 'decline' &&
    phase === 'MAIN'
      ? offer
      : null;
  const accepted =
    myOffer === null ? 0 : myOffer.to.filter((s) => myOffer.responses[s] === 'accept').length;
  const refusal = note?.kind === 'error' ? note.text : null;

  return (
    <main className="game sea" data-testid="game" data-show={show?.kind ?? 'none'}>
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
            <Board view={view} targets={targets} chosen={previewed} lit={lit} onPick={pick} />
          </div>
        ) : (
          <Board3D
            key={view.seed}
            view={view}
            targets={targets}
            chosen={previewed}
            lit={lit}
            onPick={pick}
            onFail={() => {
              setNo3D(true);
            }}
          />
        )}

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
            <ResourceTokens view={view} coming={inTheAir(show, landed, view.forSeat)} />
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
            <TurnRibbon
              view={view}
              hints={hints}
              rolling={rolling}
              justRolled={show?.kind === 'roll' && !rolling && phase === 'MAIN'}
            />
          </div>

          <div className="absolute top-(--safe-t) right-(--safe-r)">
            <OpponentPills
              view={view}
              offline={paused}
              gains={arrived(show, landed)}
              onOpen={open('players')}
            />
          </div>

          <div
            className={`absolute right-(--safe-r) bottom-(--safe-b) flex items-end gap-1.5 ${dialog !== null || phase === 'SETUP' || over || discardWait || offerToMe !== null ? 'invisible' : ''}`}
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
                  className="relative"
                  disabledReason={notNow}
                  onUnavailable={hint}
                  onClick={open('trade')}
                >
                  <Art name="trade" size={28} />
                  {t('bar.trade')}
                  {myOffer === null ? null : (
                    <span className="delta absolute -top-2 -right-1" data-testid="offer-out">
                      <span className="sr-only">{t('trade.offerOut', { n: accepted })}</span>
                      <span aria-hidden="true">{accepted === 0 ? '...' : accepted}</span>
                    </span>
                  )}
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
                  void once({ type: 'ROLL_DICE' });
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
                  !hints.canEndTurn || rolling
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
            {rolling || discardWait || offerToMe !== null
              ? null
              : news.map((e, i) => (
                  <p
                    key={`${e.version}-${i}`}
                    className={`bubble pop ${isMyTrade(e, view) ? 'bubble-done' : ''}`}
                    role="status"
                    data-testid="news"
                  >
                    {isMyTrade(e, view) ? <Art name="check" size={18} /> : null}
                    {newsText(e, view)}
                  </p>
                ))}
            {offerToMe !== null ? null : note === null ? (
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

      <div className="game-play">
        {discardWait && dialog === null ? (
          <div className="ui-scale pointer-events-none absolute right-(--safe-r) bottom-(--safe-b)">
            <DiscardWait view={view} events={events} />
          </div>
        ) : null}
        {offerToMe !== null && me !== null ? (
          <div className="ui-scale pointer-events-none absolute right-(--safe-r) bottom-(--safe-b)">
            <OfferCard view={view} offer={offerToMe} me={me} run={trade} error={refusal} />
          </div>
        ) : null}
        {show !== null && show.dice !== null && !flying ? (
          <DiceRoll
            key={`dice-${show.id}`}
            dice={show.dice}
            label={rolledText(view)}
            leaving={!rolling}
          />
        ) : null}
        {show !== null && show.steal !== null ? (
          <StolenCard key={`stolen-${show.id}`} view={view} steal={show.steal} gone={flying} />
        ) : null}
        {show !== null && flying ? (
          <Flights key={`cards-${show.id}`} flights={show.flights} me={view.forSeat} />
        ) : null}
        {/* Catches a second tap on Roll dice, which would land on End turn; any later tap shows the result. */}
        {rolling && hints.myTurn ? (
          <div className="absolute inset-0 z-3" data-testid="skip" onClick={skip} />
        ) : null}
        <p role="status" className="sr-only">
          {Object.keys(received).length === 0
            ? ''
            : t('hud.gained', { cards: bundleText(received) })}
        </p>
        <p role="status" className="sr-only">
          {offerToMe === null
            ? ''
            : t('trade.incoming', {
                name: seatName(view, offerToMe.from),
                give: bundleText(offerToMe.give),
                want: bundleText(offerToMe.want),
              })}
        </p>
      </div>

      {previewed !== null && preview?.sent === false && dialog === null ? (
        <div className="game-play">
          <PlaceCallout
            key={previewed.id}
            label={t(
              paying && previewed.piece !== 'robber'
                ? `build.do.${previewed.piece}`
                : `place.${previewed.piece === 'city' ? 'settlement' : previewed.piece}`,
            )}
            about={previewed.piece === 'robber' ? robberText(view, previewed.id) : undefined}
            cost={paying && previewed.piece !== 'robber' ? COSTS[previewed.piece] : null}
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
        <Dialog game wide title={t('trade.title')} onClose={closePanel}>
          <TradePanel view={view} hints={hints} run={trade} error={refusal} />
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
