import { createElement as h, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { createRoot, type Root } from 'react-dom/client';
import {
  hintsFromView,
  projectFor,
  shipTargetsIn,
  type GameState,
  type GameView,
} from '../../src/engine';
import { useBoardStore, useSessionStore, type ActiveSession } from '../../src/stores';
import { PaintScope } from '../../src/ui/board/SeatPaints';
import { CLASSIC_PAINTS, type Paints } from '../../src/ui/board/seat-paints';
import { Board3D } from '../../src/ui/game/Board3D';
import { FlatBoard } from '../../src/ui/game/FlatBoard';
import type { LitTile } from '../../src/ui/game/LitHex';
import {
  pirateSpots,
  shipSpots,
  targetsFor,
  type AnyTarget,
  type PlaceMode,
  type TargetPiece,
} from '../../src/ui/game/targets';
import { GameScreen } from '../../src/ui/screens/GameScreen';
import { useUpright } from '../../src/ui/hooks/use-upright';
import { inTurnOf, piecesIn, playedGame, type GameOrder } from './games';

// A stage for looking at the board: the real game screen over a prepared game, without a session. Only the
// development server serves it: http://localhost:5173/tools/board-stage/ and then `stage.show({...})` in the console,
// or through Playwright (shoot.mjs). It is in no build.

export interface Order {
  game: GameOrder;
  /** `screen`: the game screen as it is. `board`: a board of our own under its controls, with the options below. `bare`: the same without the controls. */
  what?: 'screen' | 'board' | 'bare';
  look: '3d' | 'flat';
  paints?: Paints;
  /** Spots to offer. */
  mode?: PlaceMode;
  /** And at sea: places for a new ship, ships that can be moved, places for the ship in `carried`, the pirate. */
  at?: ('ships' | 'take' | 'move' | 'pirate' | 'robber')[];
  carried?: string;
  /** A figure in somebody else's hand. */
  held?: string;
  heldPirate?: string;
  /** Number of the spot that is chosen. */
  chosen?: number;
  lit?: LitTile[];
  alarm?: boolean;
  route?: string[];
  /** Changes to the view, as plain data: pieces, robber and so on. */
  patch?: Partial<Pick<GameView, 'pieces' | 'robberHex' | 'pirateHex' | 'board' | 'seats'>>;
}

const constant = <T>(value: T) => ({ get: () => value, subscribe: () => () => undefined });

/** As much of a session as the screen reads. Nothing happens when something is pressed. */
function sessionOf(view: GameView): ActiveSession {
  const nothing = () => undefined;
  const session = {
    role: 'client',
    roomCode: null,
    status: constant('playing'),
    lobby: constant(null),
    mySeat: constant(view.forSeat),
    connection: constant('ok'),
    closeReason: constant(null),
    lastRejection: constant(null),
    startPlan: constant(null),
    game: constant(view),
    hints: constant(hintsFromView(view)),
    events: constant([]),
    pausedSeats: constant([]),
    stats: constant(null),
    summary: constant(null),
    clock: constant(null),
    badgeNews: constant(null),
    emoteNews: constant(null),
    robberHover: constant(null),
    hoverRobber: nothing,
    sendEmote: () => false,
    act: () => new Promise(nothing),
    leave: () => Promise.resolve(),
  };
  return session as unknown as ActiveSession;
}

const NO_ROUTE: string[] = [];

/** `stage.change({...})` alters the game on the board of `board` and `bare`, which shows how pieces arrive and move. */
const CHANGE = 'stage-change';
const change = (patch: Order['patch']) =>
  void window.dispatchEvent(new CustomEvent(CHANGE, { detail: patch }));

function Own({ view: first, order }: { view: GameView; order: Order }) {
  const [view, setView] = useState(first);
  useEffect(() => {
    const listen = (e: Event) => {
      const patch = (e as CustomEvent<Order['patch']>).detail;
      setView((now) => ({ ...now, ...patch }));
    };
    window.addEventListener(CHANGE, listen);
    return () => {
      window.removeEventListener(CHANGE, listen);
    };
  }, []);
  const upright = useUpright();
  const targets = useMemo((): AnyTarget[] => {
    const hints = hintsFromView(view);
    const at = order.at ?? [];
    const name = (place: string) => place;
    const hexes = Object.keys(view.board.hexes).filter((id) => id !== view.robberHex);
    return [
      ...targetsFor(view, hints, order.mode ?? null),
      ...(at.includes('ships') ? shipSpots(view, hints.shipEdges, name) : []),
      ...(at.includes('take') ? shipSpots(view, hints.movableShips, name, { take: true }) : []),
      ...(at.includes('move') && order.carried !== undefined
        ? shipSpots(view, shipTargetsIn(view, order.carried), name)
        : []),
      ...(at.includes('pirate') ? pirateSpots(view, view.board.sea ?? [], name) : []),
      ...(at.includes('robber')
        ? targetsFor(view, { ...hints, robberHexes: hexes }, 'robber')
        : []),
    ];
  }, [view, order]);
  const [picked, setPicked] = useState<AnyTarget | null>(null);
  const chosen = picked ?? (order.chosen === undefined ? null : (targets[order.chosen] ?? null));
  const foot = document.querySelector('.up-foot, [data-testid="foot"]')?.clientHeight ?? 0;
  const board = {
    view,
    targets,
    chosen,
    held: order.held ?? null,
    heldPirate: order.heldPirate ?? null,
    carried: order.carried ?? null,
    lit: order.lit ?? [],
    alarm: order.alarm ?? false,
    room: upright ? foot : null,
    route: order.route ?? NO_ROUTE,
    onPick: (target: AnyTarget | null, tile: string | null) => {
      setPicked(target);
      Object.assign(window, { picked: { target, tile } });
    },
    onRoad: (edge: string) => {
      Object.assign(window, { road: edge });
    },
  };
  return order.look === 'flat'
    ? h(FlatBoard<TargetPiece>, board)
    : h(Board3D<TargetPiece>, {
        ...board,
        onFail: () => {
          throw new Error('no 3D');
        },
      });
}

/** Our own board in the place of the screen's. */
function Under({ view, order }: { view: GameView; order: Order }) {
  const [place, setPlace] = useState<Element | null>(null);
  useEffect(() => {
    const main = document.querySelector<HTMLElement>('[data-testid="game"]');
    if (main === null) return;
    main.style.isolation = 'isolate';
    main.querySelector('[data-testid="flat-surface"]')?.setAttribute('style', 'display:none');
    setPlace(main);
  }, []);
  if (place === null) return null;
  const style = { position: 'absolute' as const, inset: 0, zIndex: -1 };
  return createPortal(h('div', { style, id: 'own' }, h(Own, { view, order })), place);
}

let root: Root | null = null;
let state: GameState | null = null;

/** Draws what is ordered and returns the view it shows. */
function show(order: Order): GameView {
  const played = playedGame(order.game);
  state = played.turn.phase === 'SETUP' ? played : inTurnOf(played, 's0');
  const view = { ...projectFor(state, 's0'), ...order.patch };
  Object.assign(window, { sea: view.board.sea, ships: view.pieces.ships });
  const own = order.what === 'board';
  useSessionStore.setState({ session: sessionOf(view) });
  useBoardStore.getState().setChoice(own ? 'flat' : order.look);
  root?.unmount();
  root = createRoot(document.getElementById('root') ?? document.body);
  if (order.what === 'bare') {
    const style = { position: 'fixed' as const, inset: 0 };
    root.render(
      h(PaintScope, {
        paints: order.paints ?? CLASSIC_PAINTS,
        children: h('main', { className: 'sea', style }, h(Own, { view, order })),
      }),
    );
    return view;
  }
  root.render(
    h(PaintScope, {
      paints: order.paints ?? CLASSIC_PAINTS,
      children: [
        h(GameScreen, { key: 'screen' }),
        own ? h(Under, { key: 'own', view, order }) : null,
      ],
    }),
  );
  return view;
}

Object.assign(window, {
  stage: { show, change, pieces: () => (state === null ? 0 : piecesIn(state)) },
});
document.title = 'ready';
