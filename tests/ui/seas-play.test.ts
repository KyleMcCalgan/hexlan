import { describe, expect, it } from 'vitest';
import {
  applyAction,
  hintsFromView,
  projectEventFor,
  projectFor,
  type Action,
  type GameState,
  type SeatId,
} from '../../src/engine';
import { seatName } from '../../src/ui/game/format';
import { soundsFor } from '../../src/ui/game/sounds';
import { isWaitedFor } from '../../src/ui/game/ticking';
import { ribbonText } from '../../src/ui/game/turn-text';
import {
  cardsTaken,
  choicesAt,
  picksUp,
  pirateText,
  questionAt,
  seasAction,
  seasNews,
  seasSpots,
  tipNow,
  tokenReasons,
  whyStays,
} from '../../src/ui/seas/model';
import { askGold, askNeutral, openingGame, sailingGame } from '../e2e/support/seas-games';

const seen = (state: GameState, seat: SeatId = 's0') => ({
  view: projectFor(state, seat),
  hints: hintsFromView(projectFor(state, seat)),
});

/** The action is allowed by the engine; what comes of it. */
function act(state: GameState, action: Action, seat: SeatId = 's0') {
  const done = applyAction(state, action, seat);
  if (!done.ok) throw new Error(done.error);
  const view = projectFor(done.state, seat);
  return {
    state: done.state,
    view,
    hints: hintsFromView(view),
    events: done.events.flatMap((e) => projectEventFor(e, seat) ?? []),
  };
}

describe('tapping the board in a game of Seas', () => {
  it('asks for road or ship only where both fit, and every spot is a legal action', () => {
    const state = sailingGame();
    const { view, hints } = seen(state);
    const spots = seasSpots(view, hints, 'any', null, false);
    const ways = spots.filter((x) => choicesAt(hints, x).length > 0);
    expect(ways.length).toBeGreaterThan(0);
    for (const x of ways) {
      expect(hints.roadEdges).toContain(x.id);
      expect(hints.shipEdges).toContain(x.id);
      act(state, seasAction(view, x, null, 'road'));
      act(state, seasAction(view, x, null, 'ship'));
    }
    const rest = spots.filter((x) => !picksUp(x) && !ways.includes(x));
    expect(rest.some((x) => x.piece === 'ship')).toBe(true);
    for (const x of rest) act(state, seasAction(view, x, null));
    // Each edge is there once.
    const edges = spots.filter((x) => x.kind === 'edge').map((x) => x.id);
    expect(new Set(edges).size).toBe(edges.length);
    expect(seasSpots(view, hints, 'any', null, true)).toEqual([]);
  });

  it('offers a road or a ship for the first road too', () => {
    const state = openingGame();
    const first = state.turn.activeSeat;
    const start = seen(state, first);
    const coast = seasSpots(start.view, start.hints, 'settlement', null, false).find((x) => {
      const next = act(state, seasAction(start.view, x, null), first);
      return next.hints.shipEdges.length > 0 && next.hints.roadEdges.length > 0;
    });
    if (coast === undefined) throw new Error('no coast');
    const next = act(state, seasAction(start.view, coast, null), first);
    const spots = seasSpots(next.view, next.hints, 'road', null, false);
    const way = spots.find((x) => choicesAt(next.hints, x).length > 0);
    if (way === undefined) throw new Error('nothing to choose');
    expect(seasAction(next.view, way, null, 'ship').type).toBe('SETUP_PLACE_SHIP');
    act(next.state, seasAction(next.view, way, null, 'ship'), first);
    act(next.state, seasAction(next.view, way, null, 'road'), first);
  });

  it('picks a ship up, lights its targets alone and says why it stays afterwards', () => {
    const state = sailingGame();
    const { view, hints } = seen(state);
    const ship = seasSpots(view, hints, 'any', null, false).find(picksUp);
    if (ship === undefined) throw new Error('no ship');
    expect(whyStays(view, hints, ship.id)).toBeNull();
    const fixed = Object.keys(view.pieces.ships ?? {}).find((e) => e !== ship.id) ?? '';
    expect(whyStays(view, hints, fixed)).not.toBeNull();
    const targets = seasSpots(view, hints, 'any', ship.id, false);
    expect(targets.length).toBeGreaterThan(1);
    const [to] = targets;
    if (to === undefined) throw new Error('no target');
    expect(questionAt(to, ship.id, true)?.cost).toBeNull();
    for (const x of targets) act(state, seasAction(view, x, ship.id));
    const after = act(state, seasAction(view, to, ship.id));
    expect(seasSpots(after.view, after.hints, 'any', null, false).some(picksUp)).toBe(false);
    expect(whyStays(after.view, after.hints, to.id)).not.toBeNull();
    expect(soundsFor(after.events, after.view).map((x) => x.name)).toContain('build');
  });

  it('lights tiles for the robber and sea for the pirate together', () => {
    const state = sailingGame((s) => {
      s.turn.phase = 'ROBBER_MOVE';
      s.turn.resumePhase = 'MAIN';
    });
    const { view, hints } = seen(state);
    const spots = seasSpots(view, hints, 'robber', null, false);
    for (const piece of ['robber', 'pirate'] as const) {
      const mine = spots.filter((x) => x.piece === piece);
      expect(mine.length).toBeGreaterThan(0);
      for (const x of mine) act(state, seasAction(view, x, null));
    }
    const sea = spots.find((x) => x.piece === 'pirate');
    expect(pirateText(view, sea?.id ?? '').title).not.toBe('');
    expect(ribbonText(view, hints)).toBe('Robber or pirate?');
  });

  it('takes the colour of a neutral piece from its place', () => {
    const state = sailingGame(askNeutral);
    const { view, hints } = seen(state);
    const spots = seasSpots(view, hints, null, null, false);
    expect(spots.length).toBeGreaterThan(0);
    for (const x of spots) {
      const owners = choicesAt(hints, x);
      if (owners.length === 0) act(state, seasAction(view, x, null));
      for (const owner of owners) act(state, seasAction(view, x, null, owner));
    }
    expect(tipNow(view, hints, spots)).toBe('neutral');
  });
});

describe('what is said in a game of Seas', () => {
  it('asks the one with gold and tells the other who is choosing', () => {
    const state = sailingGame((s) => {
      askGold(s, 's0');
    });
    const mine = seen(state);
    const other = seen(state, 's1');
    expect(ribbonText(mine.view, mine.hints)).toBe('Gold: choose your cards');
    expect(ribbonText(other.view, other.hints)).toContain('Ana');
    expect(isWaitedFor(mine.view.turn.phase, mine.hints)).toBe(true);
    expect(isWaitedFor(other.view.turn.phase, other.hints)).toBe(false);
    const done = act(state, {
      type: 'CHOOSE_GOLD',
      cards: { ore: 1, wool: 1 },
    });
    expect(seasNews(done.events, done.view)).toEqual([]);
    expect(seasNews(done.events, other.view)).toHaveLength(1);
  });

  it('has names for the neutral colours', () => {
    const state = sailingGame(askNeutral);
    const { view, hints } = seen(state);
    const owners = [...new Set(hints.neutralPlaces.map((p) => p.owner))];
    for (const owner of owners) expect(seatName(view, owner)).toMatch(/^Neutral [12]$/);
  });

  it('gives a reason for every token action that cannot be done', () => {
    const { view, hints } = seen(sailingGame());
    const now = tokenReasons(view, hints, undefined);
    expect(now.trade).toBeUndefined();
    expect(now.robber).toBeUndefined();
    expect(now.knight).toBe('You have played no Knight.');
    const poor = seen(
      sailingGame((s) => {
        if (s.seats.s0 !== undefined) s.seats.s0.tokens = 0;
      }),
    );
    expect(tokenReasons(poor.view, poor.hints, undefined).trade).toBeDefined();
    const theirs = seen(sailingGame(), 's1');
    expect(tokenReasons(theirs.view, theirs.hints, 'Not your turn').knight).toBe('Not your turn');
  });

  it('shows which cards a token brought', () => {
    const state = sailingGame();
    const done = act(state, { type: 'TOKEN_TRADE' });
    expect(cardsTaken(done.events, done.view)).toMatch(/\d/);
    expect(ribbonText(done.view, done.hints)).toBe('Give cards back');
  });
});
