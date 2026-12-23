import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Action, Resource, SeatId } from '@/engine';
import { t } from '@/i18n';
import { COSTS } from '@/session';
import {
  useResumeStore,
  useScreenStore,
  useSessionStore,
  useSoundStore,
  type ActiveSession,
} from '@/stores';
import { Art, Die } from '../art';
import { TerrainDefs } from '../board/TerrainDefs';
import { Button } from '../components/Button';
import { Dialog } from '../components/Dialog';
import { MenuPage, Waiting } from '../components/MenuPage';
import { KeepMap } from '../maps/KeepMap';
import { SoundButton } from '../components/SoundButton';
import { closeMessage } from '../close-message';
import { Board } from '../game/Board';
import { Board3D } from '../game/Board3D';
import { BoardList } from '../game/BoardList';
import { BuyCard } from '../game/BuyCard';
import { CardsDialog } from '../game/CardsDialog';
import { CostsPanel } from '../game/CostsPanel';
import { DiceRoll } from '../game/DiceRoll';
import { DiscardPanel, DiscardWait } from '../game/DiscardPanel';
import { EventLog } from '../game/EventLog';
import { FlatSurface } from '../game/FlatSurface';
import { Flights } from '../game/Flights';
import type { LitTile } from '../game/LitHex';
import { CardStack, OpponentPills, ResourceTokens, TurnRibbon } from '../game/Hud';
import { PlayerDetails } from '../game/PlayerDetails';
import { Scoreboard } from '../game/Scoreboard';
import { ClosedPanel, PausePanel } from '../game/StatusPanels';
import { SummaryDialog } from '../game/SummaryDialog';
import { TileCard } from '../game/TileCard';
import { WonDialog } from '../game/WonDialog';
import { AwardBanner } from '../game/AwardBanner';
import { PlaceCallout } from '../game/PlaceCallout';
import { BoughtCard, PlayedCard } from '../game/ShownCard';
import { SevenEdge } from '../game/SevenAlarm';
import { StealPanel, StolenCard } from '../game/StealPanel';
import { OfferCard } from '../game/OfferCard';
import { TradePanel } from '../game/TradePanel';
import { TurnTimer } from '../game/TurnTimer';
import { useSounds } from '../game/use-sounds';
import { bundleText, reasonText, seatName } from '../game/format';
import { arrived, inTheAir, underway, sevenPending } from '../game/show';
import { targetsFor, type PlaceMode, type Target } from '../game/targets';
import { robberText, rolledText } from '../game/turn-text';
import { isMyTrade, newsText } from '../game/trade';
import { useShow } from '../game/use-show';
import { useObservable } from '../hooks/use-observable';
import { usePairing } from '../hooks/use-pairing';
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

type PanelId =
  'menu' | 'costs' | 'trade' | 'cards' | 'players' | 'player' | 'log' | 'list' | 'leave';
/** What a player only reads: it can be opened at any time, also while the game waits for somebody. */
const INFO: ReadonlySet<PanelId | null> = new Set<PanelId | null>([
  'menu',
  'players',
  'player',
  'costs',
  'log',
  'list',
  'leave',
]);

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
  const setRejoining = useSessionStore((s) => s.setRejoining);
  const takeCallBack = useResumeStore((s) => s.takeCallBack);
  const view = useObservable(session.game);
  const hints = useObservable(session.hints);
  const events = useObservable(session.events);
  const status = useObservable(session.status);
  const paused = useObservable(session.pausedSeats);
  const closeReason = useObservable(session.closeReason);
  const summary = useObservable(session.summary);
  const clock = useObservable(session.clock);
  const play = useSoundStore((s) => s.play);
  const [note, setNote] = useState<Note | null>(null);
  /** The spot that was tapped, and whether its piece is on its way to the host. */
  const [preview, setPreview] = useState<{ target: Target; sent: boolean } | null>(null);
  /** A roll or a trade is on its way to the host: a second tap must not send another. */
  const [asked, setAsked] = useState(false);
  const [flat, setFlat] = useState(false);
  const [no3D, setNo3D] = useState(false);
  const { handle: calling, preparing, open: openPairing, close: closePairing } = usePairing();
  const [panel, setPanel] = useState<PanelId | null>(null);
  /** The resource whose token opened the trade dialog. */
  const [tradeFrom, setTradeFrom] = useState<Resource | null>(null);
  /** The player whose page is open, or was when a trade with them was begun. */
  const [about, setAbout] = useState<SeatId | null>(null);
  const [tradeWith, setTradeWith] = useState<SeatId | null>(null);
  /** The tile whose card is open. */
  const [tapped, setTapped] = useState<string | null>(null);
  /** After the end: the winner, the summary, or the board to look at once more. */
  const [ending, setEnding] = useState<'won' | 'summary' | 'board'>('won');
  useEffect(() => {
    if (note === null) return;
    const timer = window.setTimeout(() => {
      setNote(null);
    }, NOTE_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [note]);
  /** The host makes a code for a player who is away. */
  const callBack = useCallback(
    (seat: SeatId) => {
      if (session.role !== 'host') return;
      void openPairing(
        () => session.reconnectSeat(seat),
        (reason) => {
          setNote({ kind: 'error', text: t('resume.callFailed', { reason }) });
        },
      );
    },
    [session, openPairing],
  );
  // After a resume with one player missing, their code is the next thing anybody needs.
  useEffect(() => {
    if (!takeCallBack()) return;
    const [seat, ...others] = session.pausedSeats.get();
    if (seat !== undefined && others.length === 0) callBack(seat);
  }, [session, takeCallBack, callBack]);
  const { show, revealed, rolling, flying, landed, news, skip } = useShow(events, view);
  useSounds(events, view, show, landed);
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
    : (auto ?? (phase === 'MAIN' && hints?.myTurn === true ? 'any' : null));
  const targets = useMemo(
    () => (view === null || hints === null ? [] : targetsFor(view, hints, mode)),
    [view, hints, mode],
  );

  const lit = useMemo((): LitTile[] => {
    if (tapped !== null) return [{ id: tapped, look: 'info' }];
    if (mode === 'robber')
      return targets.map(({ id }) => ({
        id,
        look: id === preview?.target.id ? 'chosen' : 'choice',
      }));
    if (!revealed || show === null) return [];
    return show.lit.map((id) => ({ id, look: show.kind === 'robber' ? 'robber' : 'gain' }));
  }, [mode, targets, preview, revealed, show, tapped]);

  const alarm = sevenPending(events) && phase !== 'GAME_OVER';

  const goHome = () => {
    discard();
    navigate('home');
  };

  // After the end the results stay, whatever happens to the connection.
  const lost = status === 'closed' && view?.turn.phase !== 'GAME_OVER';
  const closed = (
    <ClosedPanel
      message={closeReason === null ? t('game.connectionLost') : closeMessage(closeReason)}
      onRejoin={
        rejoin !== null && session.role === 'client'
          ? () => {
              discard();
              setRejoining(true);
              navigate('join');
            }
          : null
      }
      saved={closeReason?.kind === 'host_closed'}
      onHome={goHome}
    />
  );
  if (lost && (view === null || hints === null)) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 p-6">
        <h1 className="text-2xl font-semibold">{t('game.title')}</h1>
        {closed}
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

  if (preparing) {
    return (
      <MenuPage title={t('game.title')}>
        <Waiting>{t('pair.preparing')}</Waiting>
      </MenuPage>
    );
  }
  if (calling !== null) {
    return (
      <PairingSheet
        handle={calling}
        who={seatName(view, calling.seat)}
        onClose={closePairing}
        onRetry={() => {
          callBack(calling.seat);
        }}
      />
    );
  }

  const act = async (action: Action) => {
    const r = await session.act(action);
    setNote(r.ok ? null : { kind: 'error', text: reasonText(r.reason) });
    if (!r.ok) play('stop');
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
  const pick = (target: Target | null, tile: string | null) => {
    if (preview?.sent === true) return;
    setPreview(target === null ? null : { target, sent: false });
    // A tap beside a preview only takes it away; a second tap on a tile closes its card.
    setTapped(target !== null || preview !== null || tile === tapped ? null : tile);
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
    setTapped(null);
    setPanel(id);
  };
  const closePanel = () => {
    setPanel(null);
  };
  const openPlayer = (seat: SeatId) => {
    setAbout(seat);
    open('player')();
  };
  const openTrade = (resource: Resource | null, seat: SeatId | null = null) => {
    setTradeFrom(resource);
    setTradeWith(seat);
    open('trade')();
  };
  const buyCard = () => {
    closePanel();
    void once({ type: 'BUY_DEV_CARD' });
  };

  const over = phase === 'GAME_OVER';
  const drawn = view.config.board.map;
  const canAct = phase === 'MAIN' && hints.myTurn && !hints.placingFreeRoad && !rolling;
  const notNow = canAct
    ? undefined
    : rolling && hints.myTurn
      ? t('hud.diceFirst')
      : hints.canRoll
        ? t('hud.rollFirst')
        : hints.myTurn
          ? t(hints.placingFreeRoad ? 'reason.FREE_ROADS_PENDING' : 'reason.WRONG_PHASE')
          : t('act.need.turn');
  const paying = phase === 'MAIN' && !hints.placingFreeRoad;
  const discardWait = phase === 'DISCARD' && hints.discardOwed === 0 && !rolling;
  // The cards themselves are pictures; this says the same for a screen reader.
  const received: Partial<Record<Resource, number>> = {};
  if ((show?.kind === 'roll' || show?.kind === 'start') && !rolling)
    for (const f of show.flights)
      if (f.seat === view.forSeat && f.resource !== null)
        received[f.resource] = (received[f.resource] ?? 0) + 1;

  // One dialog at a time. What the player opened comes first, so the menu can be reached while the game is paused.
  const infoPanel = INFO.has(panel) ? panel : null;
  const dialog = lost
    ? 'closed'
    : (infoPanel ??
      (over
        ? ending === 'board'
          ? null
          : ending
        : paused.length > 0
          ? 'pause'
          : hints.discardOwed > 0 && !rolling
            ? 'discard'
            : hints.stealTargets.length > 0
              ? 'steal'
              : panel));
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
  const tileCard =
    tapped !== null && dialog === null && previewed === null && offerToMe === null && !discardWait
      ? tapped
      : null;
  const refusal = note?.kind === 'error' ? note.text : null;
  const timer = <TurnTimer clock={clock} />;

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
          <FlatSurface>
            <Board
              view={view}
              targets={targets}
              chosen={previewed}
              lit={lit}
              alarm={alarm}
              onPick={pick}
            />
          </FlatSurface>
        ) : (
          <Board3D
            key={view.seed}
            view={view}
            targets={targets}
            chosen={previewed}
            lit={lit}
            alarm={alarm}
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
            <ResourceTokens
              view={view}
              coming={inTheAir(show, landed, view.forSeat)}
              tradeReason={notNow}
              onTrade={openTrade}
              onUnavailable={hint}
            />
            <div className="relative flex">
              <CardStack
                view={view}
                coming={show?.kind === 'bought' && landed === 0 ? 1 : 0}
                glow={!rolling && hints.playableCards.length > 0}
                onOpen={open('cards')}
              />
              {canAct && dialog === null && preview === null ? (
                <BuyCard view={view} hints={hints} onBuy={buyCard} onUnavailable={hint} />
              ) : null}
            </div>
          </div>

          <div
            className="absolute top-[calc(var(--safe-t)+4px)] left-[calc(var(--safe-l)+56px)] flex items-center gap-2"
            data-board-avoid=""
          >
            <button
              type="button"
              className="pill relative h-10 gap-1 px-2 after:absolute after:-inset-1.5"
              data-testid="my-points"
              onClick={open('players')}
            >
              <Art name="star" size={18} />
              <span className="sr-only">{t('hud.myPoints')}</span>
              <span className="tabular-nums">{view.me?.totalVp ?? 0}</span>
            </button>
            {timer}
          </div>

          <div className="absolute top-(--safe-t) right-(--safe-r)">
            <OpponentPills
              view={view}
              offline={paused}
              gains={arrived(show, landed)}
              coming={underway(show, landed)}
              onOpen={openPlayer}
            />
          </div>

          {/* From the bottom up: the buttons or what stands in for them, whose move it is, and passing messages. */}
          <div
            className="hud-side pointer-events-none!"
            data-card={offerToMe !== null}
            data-asking={(previewed !== null && preview?.sent === false) || tileCard !== null}
          >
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
            {note === null || offerToMe !== null ? null : (
              <p
                className="bubble"
                role={note.kind === 'error' ? 'alert' : 'status'}
                data-testid="message"
              >
                {note.text}
              </p>
            )}
            <TurnRibbon
              view={view}
              hints={hints}
              rolling={rolling}
              justRolled={show?.kind === 'roll' && !rolling && phase === 'MAIN'}
            />
            {offerToMe !== null && me !== null ? (
              <OfferCard view={view} offer={offerToMe} me={me} run={trade} error={refusal} />
            ) : discardWait && dialog === null ? (
              <DiscardWait view={view} events={events} />
            ) : over && dialog === null ? (
              <div data-board-avoid="" data-testid="actions">
                <Button
                  variant="primary"
                  className="h-16 w-28 text-lg"
                  onClick={() => {
                    setEnding('won');
                  }}
                >
                  {t('end.results')}
                </Button>
              </div>
            ) : (
              <div
                className={`flex items-end gap-1.5 ${dialog !== null || phase === 'SETUP' || over ? 'invisible' : ''}`}
                data-board-avoid=""
                data-testid="actions"
              >
                <Button
                  round
                  className="relative"
                  disabledReason={notNow}
                  onUnavailable={hint}
                  onClick={() => {
                    openTrade(null);
                  }}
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
                      !hints.canEndTurn || rolling ? (notNow ?? t('act.need.turn')) : undefined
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
            )}
          </div>
        </div>
      </div>

      <div className="game-play">
        {alarm ? <SevenEdge /> : null}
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
        {show !== null && show.bought !== null ? (
          <BoughtCard key={`bought-${show.id}`} card={show.bought} gone={flying} />
        ) : null}
        {show !== null && show.played !== null ? (
          <PlayedCard key={`played-${show.id}`} view={view} played={show.played} gone={flying} />
        ) : null}
        {show !== null && show.award !== null ? (
          <AwardBanner key={`award-${show.id}`} view={view} award={show.award} />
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

      {tileCard === null ? null : (
        <div className="game-play">
          <TileCard
            key={tileCard}
            view={view}
            hex={tileCard}
            onClose={() => {
              setTapped(null);
            }}
          />
        </div>
      )}
      {previewed !== null && preview?.sent === false && dialog === null ? (
        <div className="game-play">
          <PlaceCallout
            key={previewed.id}
            robber={previewed.piece === 'robber'}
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
          <div className="menu-grid">
            <Button variant="primary" className="w-full" onClick={closePanel}>
              <Art name="play" size={20} />
              {t('menu.resume')}
            </Button>
            <Button onClick={open('players')}>
              <Art name="star" size={22} />
              {t('bar.players')}
            </Button>
            <Button
              onClick={() => {
                navigate('rules');
              }}
            >
              <Art name="book" size={22} />
              {t('menu.rules')}
            </Button>
            <Button onClick={open('costs')}>
              <Art name="build" size={22} />
              {t('menu.costs')}
            </Button>
            <Button onClick={open('log')}>
              <Art name="scroll" size={22} />
              {t('bar.log')}
            </Button>
            <Button onClick={open('list')}>
              <Art name="list" size={20} />
              {t('menu.boardText')}
            </Button>
            <Button
              disabledReason={no3D ? t('menu.no3D') : undefined}
              onClick={() => {
                setFlat((v) => !v);
                closePanel();
              }}
            >
              <Art name="tiles" size={22} />
              {t(flat || no3D ? 'menu.board3D' : 'menu.boardFlat')}
            </Button>
            <SoundButton />
          </div>
          {/* Beside the way out, so that a drawn map does not make the menu higher than a small phone. */}
          <div className={drawn === undefined ? 'contents' : 'menu-grid'}>
            {drawn === undefined ? null : <KeepMap map={drawn} />}
            <Button
              variant="danger"
              className="w-full"
              onClick={over || status === 'closed' ? goHome : open('leave')}
            >
              <Art name="door" size={22} />
              {session.role === 'host' ? t('game.close') : t('game.leave')}
            </Button>
          </div>
        </Dialog>
      ) : null}
      {dialog === 'leave' ? (
        <Dialog
          game
          title={t(session.role === 'host' ? 'leave.titleHost' : 'leave.title')}
          onClose={closePanel}
          testId="leave"
        >
          <p className="text-center font-bold">
            {t(session.role === 'host' ? 'leave.helpHost' : 'leave.help')}
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <Button variant="danger" onClick={goHome}>
              {session.role === 'host' ? t('game.close') : t('game.leave')}
            </Button>
            <Button onClick={closePanel}>{t('leave.stay')}</Button>
          </div>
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
          <Scoreboard view={view} offline={paused} onPlayer={openPlayer} />
        </Dialog>
      ) : null}
      {dialog === 'player' && about !== null ? (
        <Dialog game wide title={seatName(view, about)} onClose={closePanel}>
          <PlayerDetails
            view={view}
            id={about}
            offline={paused.includes(about)}
            tradeReason={over || paused.length > 0 ? t('reason.WRONG_PHASE') : notNow}
            onTrade={
              about === view.forSeat || view.config.tradeMode === 'bankOnly'
                ? null
                : () => {
                    openTrade(null, about);
                  }
            }
          />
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
            error={refusal}
            onReconnect={session.role === 'host' ? callBack : null}
          />
        </Dialog>
      ) : null}
      {dialog === 'closed' ? (
        <Dialog
          title={t(
            rejoin !== null && closeReason?.kind !== 'host_closed'
              ? 'closed.title'
              : 'closed.titleOver',
          )}
        >
          {closed}
        </Dialog>
      ) : null}
      {dialog === 'won' ? (
        <WonDialog
          view={view}
          summary={summary}
          note={closeReason === null ? null : closeMessage(closeReason)}
          onSummary={() => {
            setEnding('summary');
          }}
          onHome={goHome}
          onClose={() => {
            setEnding('board');
          }}
        />
      ) : null}
      {dialog === 'summary' && summary !== null ? (
        <SummaryDialog
          view={view}
          summary={summary}
          onClose={() => {
            setEnding('won');
          }}
        />
      ) : null}
      {dialog === 'discard' ? (
        <Dialog game title={t('discard.title')} corner={timer}>
          <DiscardPanel view={view} hints={hints} run={run} />
        </Dialog>
      ) : null}
      {dialog === 'steal' ? (
        <Dialog game title={t('steal.title')} corner={timer}>
          <StealPanel view={view} hints={hints} run={run} />
        </Dialog>
      ) : null}
      {dialog === 'costs' ? (
        <Dialog game title={t('build.title')} onClose={closePanel}>
          <CostsPanel view={view} hints={hints} />
        </Dialog>
      ) : null}
      {dialog === 'trade' ? (
        <Dialog game wide title={t('trade.title')} corner={timer} onClose={closePanel}>
          <TradePanel
            view={view}
            hints={hints}
            run={trade}
            start={tradeFrom}
            only={tradeWith}
            error={refusal}
          />
        </Dialog>
      ) : null}
      {dialog === 'cards' ? (
        <CardsDialog
          view={view}
          hints={hints}
          rolling={rolling}
          notNow={notNow}
          onBuy={buyCard}
          onPlay={(action) => {
            closePanel();
            void once(action);
          }}
          onClose={closePanel}
        />
      ) : null}
    </main>
  );
}
