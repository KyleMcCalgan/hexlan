import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Action, Resource, SeatId } from '@/engine';
import { t } from '@/i18n';
import { COSTS, Store, computerSeat, type Pace, type RoomStatus } from '@/session';
import {
  goOnline,
  rejoinGame,
  useProfileStore,
  useResumeStore,
  useScreenStore,
  useSessionStore,
  useSoundStore,
  useBoardStore,
  useEmoteStore,
  type ActiveSession,
} from '@/stores';
import { Art, Die } from '../art';
import { SeatPaints } from '../board/SeatPaints';
import { DailyResult } from '../daily/DailyResult';
import { nextDaily, useDailyGame } from '../daily/today';
import { Button } from '../components/Button';
import { Bar } from '../components/Options';
import { ComputerContext } from '../opponent/ComputerSign';
import { Dialog } from '../components/Dialog';
import { MenuPage, Waiting } from '../components/MenuPage';
import { EmoteButton, EmoteSwitch, Smile } from '../emotes/EmoteButton';
import { EmoteLayer } from '../emotes/on-demand';
import { useEmotes } from '../emotes/use-emotes';
import { HelpMark } from '../help/HelpMark';
import { KeepMap } from '../maps/KeepMap';
import { VolumeSlider } from '../components/VolumeSlider';
import { closeMessage } from '../close-message';
import { Board3D } from '../game/Board3D';
import { loadCardPictures } from '../cards/pictures';
import { BuyCard } from '../game/BuyCard';
import { CardsDialog } from '../game/CardsDialog';
import { CostsPanel } from '../game/CostsPanel';
import { DiceRoll } from '../game/DiceRoll';
import { DiscardPanel, DiscardWait } from '../game/DiscardPanel';
import { FlatBoard } from '../game/FlatBoard';
import { Flights } from '../game/Flights';
import type { LitTile } from '../game/LitHex';
import { CardStack, OpponentPills, QuickStats, ResourceTokens, TurnRibbon } from '../game/Hud';
import { PlayerDetails } from '../game/PlayerDetails';
import { Scoreboard } from '../game/Scoreboard';
import { EventLog, StatsPage, SummaryDialog, prepareSummary } from '../game/on-demand';
import { ClosedPanel, PausePanel } from '../game/StatusPanels';
import { TileCard } from '../game/TileCard';
import { WonDialog } from '../game/WonDialog';
import { AwardBanner } from '../game/AwardBanner';
import { PlaceCallout } from '../game/PlaceCallout';
import { BoughtCard, PlayedCard } from '../game/ShownCard';
import { SevenEdge } from '../game/SevenAlarm';
import { StealPanel, StolenCard } from '../game/StealPanel';
import { OfferCard } from '../game/OfferCard';
import { TradePanel } from '../game/TradePanel';
import { RoutePill, RouteStatus } from '../game/RoutePill';
import { TurnTimer } from '../game/TurnTimer';
import { useHeld } from '../game/use-held';
import { useSounds } from '../game/use-sounds';
import { useTicking } from '../game/use-ticking';
import { bundleText, reasonText, seatName } from '../game/format';
import { arrived, inTheAir, underway, sevenPending } from '../game/show';
import { targetsFor, type AnyTarget, type PlaceMode } from '../game/targets';
import { robberText, rolledText } from '../game/turn-text';
import { NO_CARDS, type CardsForm } from '../game/dev-cards';
import {
  NO_DRAFT,
  bankActions,
  inTurn,
  isMyTrade,
  newTrade,
  newsText,
  type BankChoice,
  type TradeForm,
} from '../game/trade';
import { useRoute } from '../game/use-route';
import { useShow } from '../game/use-show';
import { useUpright } from '../hooks/use-upright';
import { useBack } from '../hooks/use-back';
import { useObservable } from '../hooks/use-observable';
import { usePairing } from '../hooks/use-pairing';
import { AskBar } from '../upright/AskBar';
import { CardsSheet } from '../upright/CardsSheet';
import { DiscardSheet } from '../upright/DiscardSheet';
import { Foot } from '../upright/Foot';
import { OfferSheet } from '../upright/OfferSheet';
import { StealSheet } from '../upright/StealSheet';
import { TopStrip } from '../upright/TopStrip';
import { TradeSheet } from '../upright/TradeSheet';
import { TurnDock } from '../upright/TurnDock';
import { RoomPanel } from '../online/RoomPanel';
import { useSeasKit } from '../seas/use-kit';
import { PairingSheet } from './PairingSheet';

export function GameScreen() {
  const session = useSessionStore((s) => s.session);
  const navigate = useScreenStore((s) => s.navigate);
  useEffect(() => {
    if (session === null) navigate('home');
  }, [session, navigate]);
  if (session === null) return null;
  return <Painted session={session} />;
}

function Painted({ session }: { session: ActiveSession }) {
  const lobby = useObservable(session.lobby);
  const computer = useMemo(() => (lobby === null ? null : computerSeat(lobby)), [lobby]);
  return (
    <SeatPaints lobby={lobby}>
      <ComputerContext value={computer}>
        {/* "Play again" brings a new game to the same screen: nothing of the old one stays. */}
        <GameBody
          key={lobby?.sessionId}
          game={lobby?.sessionId ?? ''}
          session={session}
          computer={computer !== null}
        />
      </ComputerContext>
    </SeatPaints>
  );
}

type PanelId =
  | 'menu'
  | 'costs'
  | 'trade'
  | 'cards'
  | 'tokens'
  | 'players'
  | 'player'
  | 'stats'
  | 'log'
  | 'leave';
/** What a player only reads: it can be opened at any time, also while the game waits for somebody. */
const INFO: ReadonlySet<PanelId | null> = new Set<PanelId | null>([
  'menu',
  'players',
  'player',
  'stats',
  'costs',
  'log',
  'leave',
]);

/** A passing message above the buttons: a refusal, or why a button is unavailable. */
interface Note {
  text: string;
  kind: 'error' | 'hint';
}
const NOTE_MS = 4000;
/** A second tap on Buy this soon after a purchase is the other half of a double tap, not a second card. */
const BUY_AGAIN_MS = 700;
/** Only a host has a room. */
const NO_ROOM = new Store<RoomStatus | null>(null);

function GameBody({
  game,
  session,
  computer,
}: {
  /** The id of this game's session. */
  game: string;
  session: ActiveSession;
  computer: boolean;
}) {
  const navigate = useScreenStore((s) => s.navigate);
  /** A page to read lies over the game: no window may open on top of it (D-099). */
  const reading = useScreenStore((s) => s.screen !== 'game');
  const discard = useSessionStore((s) => s.discard);
  const rejoin = useSessionStore((s) => s.rejoin);
  const canGoOnline = useSessionStore((s) => s.deps?.online !== undefined);
  const takeCallBack = useResumeStore((s) => s.takeCallBack);
  const view = useObservable(session.game);
  const hints = useObservable(session.hints);
  const events = useObservable(session.events);
  const status = useObservable(session.status);
  const paused = useObservable(session.pausedSeats);
  const closeReason = useObservable(session.closeReason);
  const room = useObservable(session.role === 'host' ? session.room : NO_ROOM);
  /** The missing players come back by themselves (ADR-014). */
  const online =
    session.role === 'host' ? room !== null && room.state !== 'closed' : session.roomCode !== null;
  const summary = useObservable(session.summary);
  const clock = useObservable(session.clock);
  const play = useSoundStore((s) => s.play);
  const playAgain = useSessionStore((s) => s.playAgain);
  const daily = useDailyGame(summary?.record);
  const pace = useProfileStore((s) => s.pace) ?? 'normal';
  const choosePace = (next: Pace) => {
    useProfileStore.getState().setPace(next);
    if (session.role === 'host') session.setPace(next);
  };
  const [note, setNote] = useState<Note | null>(null);
  /** The spot that was tapped, and whether its piece is on its way to the host. */
  const [preview, setPreview] = useState<{ target: AnyTarget; sent: boolean } | null>(null);
  /** What only a game of Seas has; null in any other. */
  const seas = view?.config.seas !== undefined;
  const { kit, failed: noKit, retry: retryKit } = useSeasKit(seas);
  /** The edge of the ship that has been picked up. */
  const [lifted, setLifted] = useState<string | null>(null);
  /** The pirate is asked to leave the map. */
  const [pirateOff, setPirateOff] = useState(false);
  /** A roll or a trade is on its way to the host: a second tap must not send another. */
  const [asked, setAsked] = useState(false);
  const flat = useBoardStore((s) => s.choice) === 'flat';
  const [no3D, setNo3D] = useState(false);
  const { handle: calling, preparing, open: openPairing, close: closePairing } = usePairing();
  const [panel, setPanel] = useState<PanelId | null>(null);
  /** The half-made trade or card that the menu was opened over: it is there again after the rulebook. */
  const [underMenu, setUnderMenu] = useState<PanelId | null>(null);
  // Half-made choices live here and not in their windows, so that turning the phone loses nothing (D-087).
  const [tradeForm, setTradeForm] = useState<TradeForm | null>(null);
  const [cardsForm, setCardsForm] = useState<CardsForm>(NO_CARDS);
  const [discards, setDiscards] = useState<Record<Resource, number>>(NO_DRAFT);
  /** When the last development card was bought. */
  const boughtAt = useRef(-Infinity);
  const upright = useUpright();
  /** Height of what stands at the bottom of the upright screen. */
  const [foot, setFoot] = useState(0);
  /** The player whose page is open. */
  const [about, setAbout] = useState<SeatId | null>(null);
  /** The tile whose card is open. */
  const [tapped, setTapped] = useState<string | null>(null);
  /** The road that was tapped, with the longest route through it. */
  const { shown: route, roads: routeRoads, tap: tapRoad, clear: clearRoute } = useRoute(view);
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
  const { show, revealed, rolling, flying, landed, news, skip, stale } = useShow(
    events,
    view,
    computer,
  );
  useEffect(loadCardPictures, []);
  useSounds(events, view, show, landed);
  // The statistics must not give a roll away while the dice are still moving.
  const stats = useHeld(useObservable(session.stats), rolling || stale);
  useTicking(clock, view, hints);
  const emotes = useEmotes(session, useObservable(session.mySeat), game, !computer);
  const ended = summary !== null;
  useEffect(() => {
    if (ended) prepareSummary();
  }, [ended]);
  // Hooks come before the early returns below, so the placing mode is worked out here.
  const phase = view?.turn.phase;
  const auto: PlaceMode =
    hints === null
      ? null
      : phase === 'SETUP'
        ? hints.settlementVertices.length > 0
          ? 'settlement'
          : 'road'
        : hints.robberHexes.length > 0 || hints.pirateHexes.length > 0
          ? 'robber'
          : hints.placingFreeRoad
            ? 'road'
            : null;
  // Nothing on the board may give the roll away while the dice are still moving.
  // An upright sheet leaves the board in sight, but a tap on it must not build anything meanwhile.
  const covered = upright && (panel === 'trade' || panel === 'cards');
  const mode: PlaceMode =
    rolling || covered
      ? null
      : (auto ?? (phase === 'MAIN' && hints?.myTurn === true ? 'any' : null));
  // A ship that was picked up is down again as soon as it cannot be moved any more.
  const carried = lifted !== null && hints?.movableShips.includes(lifted) === true ? lifted : null;
  const shut = rolling || covered;
  const targets = useMemo(
    (): readonly AnyTarget[] =>
      view === null || hints === null || (seas && kit === null)
        ? []
        : kit === null
          ? targetsFor(view, hints, mode)
          : kit.seasSpots(view, hints, mode, carried, shut),
    [view, hints, mode, seas, kit, carried, shut],
  );

  // Everybody sees on which tile the robber or the pirate is being tried (D-130). Tiles of the sea are the pirate's.
  const hover = useObservable(session.robberHover);
  const hovered = rolling ? null : (hover?.hex ?? null);
  const atSea = hovered !== null && view?.board.sea?.includes(hovered) === true;
  const held = atSea ? null : hovered;
  const heldPirate = atSea ? hovered : null;
  const trying = preview?.target.piece === 'robber' || preview?.target.piece === 'pirate';
  const tried = mode === 'robber' && trying ? preview.target.id : null;
  const told = useRef<string | null>(null);
  useEffect(() => {
    if (told.current === tried) return;
    told.current = tried;
    session.hoverRobber(tried);
  }, [session, tried]);

  const lit = useMemo((): LitTile[] => {
    if (tapped !== null) return [{ id: tapped, look: 'info' }];
    if (mode === 'robber')
      return targets.map(({ id }) => ({
        id,
        look: id === preview?.target.id ? 'chosen' : 'choice',
      }));
    if (hovered !== null) return [{ id: hovered, look: 'chosen' }];
    if (!revealed || show === null) return [];
    if (show.kind === 'robber') return show.lit.map((id) => ({ id, look: 'robber' }));
    // A number that brings nobody anything dims nothing, nor may the dark hide a piece that is being placed.
    const pays = show.flights.length > 0 && preview === null;
    return show.lit.map((id) => ({ id, look: 'gain', pays }));
  }, [mode, targets, preview, hovered, revealed, show, tapped]);

  // What was chosen belongs to one question: cards to discard, or to take or give with Seas.
  const cardsAsked = hints === null ? undefined : kit?.cardQuestion(hints);
  const owed = cardsAsked === undefined ? (hints?.discardOwed ?? 0) : -cardsAsked.count;
  const [owedBefore, setOwedBefore] = useState(owed);
  if (owed !== owedBefore) {
    setOwedBefore(owed);
    setDiscards(NO_DRAFT);
  }

  const alarm = sevenPending(events) && phase !== 'GAME_OVER';

  const goHome = () => {
    discard();
    navigate('home');
  };

  // After the end the results stay, whatever happens to the connection.
  const lost = status === 'closed' && view?.turn.phase !== 'GAME_OVER';
  const openMenu = () => {
    setUnderMenu(panel === 'trade' || panel === 'cards' ? panel : null);
    setNote(null);
    setPreview(null);
    setTapped(null);
    clearRoute();
    setPanel('menu');
  };
  // Dialogs and sheets answer for themselves; this is for what lies directly on the board, and then for the game.
  useBack(() => {
    if (reading) navigate('game');
    else if (lost || view === null || hints === null) goHome();
    else if (preparing || preview?.sent === true) return;
    else if (preview !== null) setPreview(null);
    else if (carried !== null) setLifted(null);
    else if (pirateOff) setPirateOff(false);
    else if (tapped !== null) setTapped(null);
    else if (route !== null) clearRoute();
    else openMenu();
  });
  const closed = (
    <ClosedPanel
      message={closeReason === null ? t('game.connectionLost') : closeMessage(closeReason)}
      onRejoin={
        rejoin !== null && session.role === 'client'
          ? () => {
              discard();
              rejoinGame();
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
        <Button variant="danger" onClick={goHome}>
          {t('game.leave')}
        </Button>
      </main>
    );
  }

  if (seas && kit === null) {
    return (
      <MenuPage title={t('game.title')} onLeave={goHome}>
        {noKit ? (
          <>
            <p role="alert" className="menu-notice">
              {t('common.loadFailed')}
            </p>
            <Button variant="primary" large onClick={retryKit}>
              {t('pair.tryAgain')}
            </Button>
          </>
        ) : (
          <Waiting>{t('game.starting')}</Waiting>
        )}
      </MenuPage>
    );
  }

  if (preparing) {
    return (
      <MenuPage title={t('game.title')} onLeave={() => undefined}>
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
      if (ok && action.type === 'CONFIRM_TRADE') setPanel(null);
    });
  };
  /** One BANK_TRADE per lot (D-112). What has been traded leaves the form, so after a refusal only the rest stands. */
  const tradeWithBank = (choice: BankChoice) => {
    if (asked) return;
    setAsked(true);
    void inTurn(bankActions(choice, hints.bankRates), act, (n) => {
      const rest = { bankGive: choice.bankGive.slice(n), bankTake: choice.bankTake.slice(n) };
      setTradeForm((f) => (f === null ? null : { ...f, ...rest }));
    }).then((all) => {
      setAsked(false);
      if (all) setPanel((p) => (p === 'trade' ? null : p));
    });
  };
  const hint = (text: string) => {
    // The other half of a double tap on Buy finds the cards spent: that is nothing to complain about.
    if (performance.now() - boughtAt.current < BUY_AGAIN_MS) return;
    setNote({ kind: 'hint', text });
  };
  // A preview lasts only as long as its spot is legal: another turn or a lost card takes it away.
  const previewed =
    targets.find((x) => x.id === preview?.target.id && x.piece === preview.target.piece) ?? null;
  const pick = (target: AnyTarget | null, tile: string | null) => {
    clearRoute();
    if (preview?.sent === true || covered) return;
    // While the computer is waited for, a tap only ends the wait: it places and selects nothing.
    if (computer && session.role === 'host' && session.skipWait()) {
      setTapped(null);
      return;
    }
    setPirateOff(false);
    if (target !== null && kit?.picksUp(target) === true) {
      setPreview(null);
      setTapped(null);
      setLifted(target.id);
      return;
    }
    // A tap beside the places for a ship that was picked up puts it back.
    if (target === null && preview === null && carried !== null) {
      setLifted(null);
      return;
    }
    setPreview(target === null ? null : { target, sent: false });
    // A tap beside a preview only takes it away; a second tap on a tile closes its card.
    setTapped(target !== null || preview !== null || tile === tapped ? null : tile);
  };
  /** A road piece can be asked about at any time; here too a tap ends the wait for the computer. */
  const pickRoad = (edge: string) => {
    if (preview?.sent === true) return;
    if (computer && session.role === 'host') session.skipWait();
    setTapped(null);
    setPreview(null);
    setLifted(null);
    tapRoad(edge);
    const why = kit?.whyStays(view, hints, edge) ?? null;
    if (why !== null) hint(why);
  };
  const place = (target: AnyTarget, choice: 'road' | 'ship' | SeatId | null = null) => {
    const { piece, id } = target;
    const setup = phase === 'SETUP';
    const action: Action =
      kit !== null
        ? kit.seasAction(view, target, carried, choice)
        : piece === 'settlement'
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
      setLifted(null);
    });
  };

  const me = hints.seat;
  const offer = view.pendingTrade;
  const myOffer = offer?.from === me ? offer : null;
  const open = (id: PanelId) => () => {
    setNote(null);
    setPreview(null);
    setLifted(null);
    setTapped(null);
    clearRoute();
    if (id === 'cards') setCardsForm(NO_CARDS);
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
    setTradeForm(newTrade(view, resource, seat));
    open('trade')();
  };
  const buyCard = () => {
    if (performance.now() - boughtAt.current < BUY_AGAIN_MS) return;
    closePanel();
    setTapped(null);
    void once({ type: 'BUY_DEV_CARD' }).then((ok) => {
      if (ok) boughtAt.current = performance.now();
    });
  };

  const over = phase === 'GAME_OVER';
  /** Leaving ends the game for others too; against the computer there are none. */
  const closes = session.role === 'host' && !computer;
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
  const dialog = reading
    ? null
    : lost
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
                : cardsAsked !== undefined && !rolling
                  ? 'decide'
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
  const mine = view.forSeat === 'public' ? undefined : view.seats[view.forSeat];
  /** The player's own numbers, beside their own points. */
  const myStats =
    mine === undefined ? null : (
      <QuickStats
        own
        view={view}
        id={mine.id}
        seat={mine}
        coming={Object.values(inTheAir(show, landed, view.forSeat)).reduce((a, n) => a + n, 0)}
        size={20}
      />
    );
  const prompt =
    kit !== null &&
    previewed === null &&
    dialog === null &&
    !rolling &&
    (carried !== null || (phase === 'ROBBER_MOVE' && hints.pirateHexes.includes(null))) ? (
      <kit.SeasPrompt
        carried={carried !== null}
        pirate={carried !== null ? null : pirateOff ? 'sure' : 'offer'}
        onDrop={() => {
          setLifted(null);
        }}
        onPirate={(step) => {
          setPirateOff(step === 'sure');
          if (step === 'yes') run({ type: 'MOVE_PIRATE', hex: null });
        }}
      />
    ) : null;
  const tokens =
    kit === null ? null : (
      <kit.TokenButton view={view} hints={hints} rolling={rolling} onOpen={open('tokens')} />
    );
  const messages = (
    <>
      {kit === null ? null : (
        <>
          <kit.SeasNews view={view} events={events} waiting={rolling || stale} />
          <kit.SeasTip
            game={game}
            tip={rolling || dialog !== null ? null : kit.tipNow(view, hints, targets)}
          />
        </>
      )}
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
    </>
  );
  const canShow = status === 'playing' || status === 'ended';
  const justRolled = show?.kind === 'roll' && !rolling && phase === 'MAIN';
  const roll = () => {
    void once({ type: 'ROLL_DICE' });
  };
  const endTurn = () => {
    setPreview(null);
    run({ type: 'END_TURN' });
  };
  const results = (className: string) => (
    <Button
      variant="primary"
      className={className}
      onClick={() => {
        setEnding('won');
      }}
    >
      {t('end.results')}
    </Button>
  );
  /** The question about the previewed piece, the same in both layouts. */
  const own = previewed === null ? null : (kit?.questionAt(previewed, carried, paying) ?? null);
  const piece = previewed?.piece;
  const ask =
    previewed !== null && piece !== undefined && preview?.sent === false && dialog === null
      ? {
          label:
            own?.label ??
            (piece === 'ship' || piece === 'pirate'
              ? ''
              : t(
                  paying && piece !== 'robber'
                    ? `build.do.${piece}`
                    : `place.${piece === 'city' ? 'settlement' : piece}`,
                )),
          about:
            piece === 'robber'
              ? robberText(view, previewed.id)
              : piece === 'pirate'
                ? kit?.pirateText(view, previewed.id)
                : undefined,
          cost:
            own !== null
              ? own.cost
              : paying && piece !== 'robber' && piece !== 'pirate'
                ? COSTS[piece]
                : null,
          ...(kit === null || kit.choicesAt(hints, previewed).length === 0
            ? {}
            : {
                either: (
                  <kit.Choices
                    view={view}
                    hints={hints}
                    spot={previewed}
                    paying={paying}
                    onPick={(choice) => {
                      place(previewed, choice);
                    }}
                  />
                ),
              }),
          onConfirm: () => {
            place(previewed);
          },
          onCancel: () => {
            setPreview(null);
          },
        }
      : null;
  const trading =
    tradeForm === null
      ? null
      : {
          view,
          hints,
          run: trade,
          onBank: tradeWithBank,
          form: tradeForm,
          onForm: (change: Partial<TradeForm>) => {
            setTradeForm((f) => (f === null ? null : { ...f, ...change }));
          },
          error: refusal,
        };
  const discarding = {
    view,
    hints,
    run,
    chosen: discards,
    onChoose: (r: Resource, n: number) => {
      setDiscards((c) => ({ ...c, [r]: n }));
    },
  };
  const cards = {
    view,
    hints,
    rolling,
    notNow,
    form: cardsForm,
    onForm: (change: Partial<CardsForm>) => {
      setCardsForm((f) => ({ ...f, ...change }));
    },
    onBuy: buyCard,
    onPlay: (action: Action) => {
      closePanel();
      void once(action);
    },
    onClose: closePanel,
  };
  const decide =
    kit === null ? null : (
      <kit.Decide
        view={view}
        hints={hints}
        events={events}
        chosen={discards}
        onChoose={setDiscards}
        onSend={run}
        timer={timer}
      />
    );
  /** What stands at the bottom of the upright screen. */
  const footId =
    dialog === 'discard' ||
    dialog === 'decide' ||
    dialog === 'steal' ||
    dialog === 'trade' ||
    dialog === 'cards'
      ? dialog
      : offerToMe !== null
        ? 'offer'
        : ask !== null
          ? 'ask'
          : hints.canRoll
            ? 'roll'
            : hints.myTurn
              ? 'turn'
              : 'wait';
  const footOf = () => {
    if (footId === 'decide') return decide;
    if (footId === 'discard') return <DiscardSheet {...discarding} />;
    if (footId === 'steal') return <StealSheet view={view} hints={hints} run={run} />;
    if (footId === 'trade' && trading !== null)
      return <TradeSheet {...trading} onClose={closePanel} />;
    if (footId === 'cards') return <CardsSheet {...cards} />;
    if (footId === 'offer' && offerToMe !== null && me !== null)
      return <OfferSheet view={view} offer={offerToMe} me={me} run={trade} error={refusal} />;
    return (
      <TurnDock
        view={view}
        hints={hints}
        rolling={rolling}
        justRolled={justRolled}
        coming={inTheAir(show, landed, view.forSeat)}
        cardsComing={show?.kind === 'bought' && landed === 0 ? 1 : 0}
        notNow={notNow}
        prompt={prompt}
        instead={ask !== null ? <AskBar {...ask} /> : over ? results('up-main text-xl') : null}
        extra={
          discardWait && dialog === null ? (
            <div className="flex justify-end" data-board-avoid="">
              <DiscardWait view={view} events={events} />
            </div>
          ) : null
        }
        accepted={myOffer === null ? null : accepted}
        onBuy={buyCard}
        onTrade={openTrade}
        onCards={open('cards')}
        onRoll={roll}
        onEnd={endTurn}
        onUnavailable={hint}
      />
    );
  };

  return (
    <main
      className={`game sea ${upright ? 'upright' : ''}`}
      style={upright ? { ['--foot' as string]: `${foot}px` } : undefined}
      data-testid="game"
      data-show={show?.kind ?? 'none'}
    >
      <h1 className="sr-only">{t('game.title')}</h1>
      <div className="absolute inset-0">
        {flat || no3D ? (
          <FlatBoard
            view={view}
            targets={targets}
            chosen={previewed}
            held={held}
            heldPirate={heldPirate}
            carried={carried}
            lit={lit}
            alarm={alarm}
            room={upright ? foot : null}
            onPick={pick}
            route={routeRoads}
            onRoad={pickRoad}
          />
        ) : (
          <Board3D
            key={view.seed}
            view={view}
            targets={targets}
            chosen={previewed}
            held={held}
            heldPirate={heldPirate}
            carried={carried}
            lit={lit}
            alarm={alarm}
            room={upright ? foot : null}
            onPick={pick}
            route={routeRoads}
            onRoad={pickRoad}
            onFail={() => {
              setNo3D(true);
            }}
          />
        )}

        {upright ? (
          <>
            <TopStrip
              view={view}
              offline={paused}
              gains={arrived(show, landed)}
              coming={underway(show, landed)}
              stats={myStats}
              timer={timer}
              messages={
                <>
                  <RoutePill view={view} shown={route} />
                  {messages}
                </>
              }
              onOpen={openPlayer}
              onMenu={openMenu}
              onPoints={open('players')}
            />
            <Foot id={footId} onHeight={setFoot}>
              {footOf()}
            </Foot>
            {dialog === null ? tokens : null}
            {canShow ? <EmoteButton emotes={emotes} place="foot" hidden={dialog !== null} /> : null}
          </>
        ) : (
          <div className="ui-scale pointer-events-none absolute inset-0 *:pointer-events-auto">
            <div className="absolute top-(--safe-t) bottom-(--safe-b) left-(--safe-l) flex flex-col justify-between">
              <button
                type="button"
                className="btn btn-round size-12"
                aria-label={t('menu.title')}
                data-board-avoid=""
                onClick={openMenu}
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
              {myStats}
              {tokens}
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
              {messages}
              <RoutePill view={view} shown={route} />
              <TurnRibbon view={view} hints={hints} rolling={rolling} justRolled={justRolled} />
              {prompt}
              {offerToMe !== null && me !== null ? (
                <OfferCard view={view} offer={offerToMe} me={me} run={trade} error={refusal} />
              ) : discardWait && dialog === null ? (
                <DiscardWait view={view} events={events} />
              ) : over && dialog === null ? (
                <div data-board-avoid="" data-testid="actions">
                  {results('h-16 w-28 text-lg')}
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
                      onClick={roll}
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
                      onClick={endTurn}
                    >
                      {t('act.endTurn')}
                    </Button>
                  )}
                </div>
              )}
              {canShow ? (
                <EmoteButton
                  emotes={emotes}
                  place="side"
                  hidden={dialog !== null || offerToMe !== null}
                />
              ) : null}
            </div>
          </div>
        )}
      </div>
      {computer ? null : <EmoteLayer view={view} shown={emotes.shown} />}

      <div>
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
        <RouteStatus view={view} shown={route} />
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
        <div>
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
      {ask !== null && previewed !== null && !upright ? (
        <PlaceCallout key={previewed.id} robber={previewed.kind === 'hex'} {...ask} />
      ) : null}

      {dialog === 'menu' ? (
        <Dialog game title={t('menu.title')} onClose={closePanel} testId="menu">
          <div className="game-menu">
            <section>
              <h3 className="menu-head">{t('menu.lookUp')}</h3>
              <div className="menu-grid">
                <Button onClick={open('players')}>
                  <Art name="star" size={22} />
                  {t('bar.players')}
                </Button>
                <Button onClick={open('stats')}>
                  <Art name="race" size={22} />
                  {t('stats.title')}
                </Button>
                <Button onClick={open('log')}>
                  <Art name="scroll" size={22} />
                  {t('bar.log')}
                </Button>
                <Button onClick={open('costs')}>
                  <Art name="build" size={22} />
                  {t('menu.costs')}
                </Button>
                <Button
                  onClick={() => {
                    setPanel(underMenu);
                    navigate('help');
                  }}
                >
                  <HelpMark size={22} />
                  {t('help.title')}
                </Button>
                <Button
                  onClick={() => {
                    setPanel(underMenu);
                    navigate('rules');
                  }}
                >
                  <Art name="book" size={22} />
                  {t('menu.rules')}
                </Button>
              </div>
            </section>
            <section>
              <h3 className="menu-head">{t('menu.settings')}</h3>
              <div className="card-row menu-set">
                <VolumeSlider />
                <div className="menu-row">
                  <Art name="tiles" size={22} />
                  <Bar
                    label={t('menu.board')}
                    note={no3D ? t('menu.no3D') : undefined}
                    locked={no3D}
                    value={flat || no3D ? 'flat' : '3d'}
                    options={[
                      { value: 'flat', text: t('menu.boardIsFlat') },
                      { value: '3d', text: t('menu.boardIs3D') },
                    ]}
                    onChange={(v) => {
                      useBoardStore.getState().setChoice(v === '3d' ? '3d' : 'flat');
                      // So that the board can be seen at once.
                      closePanel();
                    }}
                  />
                </div>
                {computer ? (
                  <div className="menu-row">
                    <Art name="clock" size={22} />
                    <Bar
                      label={t('computer.pace')}
                      value={pace}
                      options={(['normal', 'fast'] as const).map((value) => ({
                        value,
                        text: t(`computer.pace.${value}`),
                      }))}
                      onChange={(v) => {
                        choosePace(v as Pace);
                      }}
                    />
                  </div>
                ) : (
                  <div className="menu-row">
                    <Smile size={22} />
                    <EmoteSwitch
                      label={t('emotes.title')}
                      on={emotes.on}
                      onChange={useEmoteStore.getState().setOn}
                    />
                  </div>
                )}
                {drawn === undefined ? null : (
                  <div className="menu-row">
                    <Art name="path" size={22} />
                    <span className="grow">{t('menu.map')}</span>
                    <KeepMap map={drawn} short />
                  </div>
                )}
              </div>
              <div className="menu-out">
                <Button
                  variant="danger"
                  onClick={over || status === 'closed' ? goHome : open('leave')}
                >
                  <Art name="door" size={20} />
                  {t(closes ? 'menu.close' : 'menu.leave')}
                </Button>
                <Button variant="primary" onClick={closePanel}>
                  <Art name="play" size={20} />
                  {t('menu.resume')}
                </Button>
              </div>
            </section>
          </div>
        </Dialog>
      ) : null}
      {dialog === 'leave' ? (
        <Dialog
          game
          title={t(closes ? 'leave.titleHost' : 'leave.title')}
          onClose={closePanel}
          testId="leave"
        >
          <p className="text-center font-bold">
            {t(computer ? 'computer.leaveHelp' : closes ? 'leave.helpHost' : 'leave.help')}
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <Button variant="danger" onClick={goHome}>
              {closes ? t('game.close') : t('game.leave')}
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
            emotes={emotes}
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
      {dialog === 'stats' ? (
        <Dialog game wide title={t('stats.title')} onClose={closePanel} testId="stats">
          <StatsPage view={view} stats={stats} />
        </Dialog>
      ) : null}
      {dialog === 'log' ? (
        <Dialog game title={t('log.title')} onClose={closePanel}>
          <EventLog view={view} events={events} />
        </Dialog>
      ) : null}
      {dialog === 'pause' ? (
        <Dialog game title={t('pause.title')}>
          <PausePanel
            view={view}
            paused={paused}
            onMenu={openMenu}
            error={refusal}
            onReconnect={session.role === 'host' && !online ? callBack : null}
            help={
              online
                ? t(
                    session.role === 'client' &&
                      view.forSeat !== 'public' &&
                      paused.includes(view.forSeat)
                      ? 'online.back'
                      : 'online.comesBack',
                  )
                : null
            }
            room={
              session.role !== 'host' ? null : room !== null ? (
                <RoomPanel session={session} />
              ) : canGoOnline ? (
                <Button
                  onClick={() => {
                    goOnline(session);
                  }}
                >
                  {t('online.button')}
                </Button>
              ) : null
            }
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
          corner={canShow ? <EmoteButton emotes={emotes} place="middle" /> : null}
          {...(daily === null ? {} : { againLabel: t(daily.next ? 'daily.next' : 'daily.again') })}
          {...(computer
            ? {
                onPlayAgain: () => {
                  void playAgain(daily === null ? undefined : nextDaily()).then((r) => {
                    if (!r.ok)
                      setNote({
                        kind: 'error',
                        text: t('computer.againFailed', { reason: r.error.code }),
                      });
                  });
                },
              }
            : {})}
          onClose={() => {
            setEnding('board');
          }}
        >
          {daily === null ? null : <DailyResult game={daily.game} date={daily.date} />}
        </WonDialog>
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
      {dialog === 'discard' && !upright ? (
        <Dialog game title={t('discard.title')} corner={timer}>
          <DiscardPanel {...discarding} />
        </Dialog>
      ) : null}
      {dialog === 'decide' && !upright ? decide : null}
      {dialog === 'tokens' && kit !== null ? (
        <kit.TokenDialog
          view={view}
          hints={hints}
          notNow={rolling ? t('hud.diceFirst') : hints.myTurn ? undefined : t('act.need.turn')}
          onAct={(action) => {
            closePanel();
            void once(action);
          }}
          onClose={closePanel}
        />
      ) : null}
      {dialog === 'steal' && !upright ? (
        <Dialog game title={t('steal.title')} corner={timer}>
          <StealPanel view={view} hints={hints} run={run} />
        </Dialog>
      ) : null}
      {dialog === 'costs' ? (
        <Dialog game title={t('build.title')} onClose={closePanel}>
          <CostsPanel view={view} hints={hints} />
        </Dialog>
      ) : null}
      {dialog === 'trade' && trading !== null && !upright ? (
        <Dialog game wide title={t('trade.title')} corner={timer} onClose={closePanel}>
          <TradePanel {...trading} />
        </Dialog>
      ) : null}
      {dialog === 'cards' && !upright ? <CardsDialog {...cards} /> : null}
    </main>
  );
}
