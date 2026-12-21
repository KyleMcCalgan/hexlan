import { describe, expect, it } from 'vitest';
import { applyAction } from './apply';
import { topology } from './board/topology';
import { TERRAIN_RESOURCE } from './ids';
import { getLegalActions } from './legal';
import { seatOf } from './seats';
import { edit, mainPhase, must, newGame, playing, rejected, runSetup } from './testing/kit';

describe('rules §1 setup', () => {
  it('§1.3-1.6 a finished opening leaves 2 settlements and 2 roads each and the first seat to roll', () => {
    const start = newGame(3);
    expect(start.turn.activeSeat).toBe('s0');
    expect(start.turn.setupStep?.expecting).toBe('settlement');
    const s = runSetup(start);
    expect(s.turn.phase).toBe('PRE_ROLL');
    expect(s.turn.activeSeat).toBe('s0');
    expect(s.turn.turnNumber).toBe(1);
    for (const id of s.seatOrder) {
      expect(seatOf(s, id).remaining).toEqual({ roads: 13, settlements: 3, cities: 4 });
    }
  });

  it('§1.4 the second round runs in reverse order', () => {
    let s = newGame(3);
    const actives: string[] = [];
    for (let i = 0; i < 12; i += 1) {
      actives.push(s.turn.activeSeat);
      const legal = getLegalActions(s, s.turn.activeSeat);
      s =
        legal.settlementVertices.length > 0
          ? must(s, {
              type: 'SETUP_PLACE_SETTLEMENT',
              vertex: legal.settlementVertices[(i * 5) % legal.settlementVertices.length] as string,
            }).state
          : must(s, { type: 'SETUP_PLACE_ROAD', edge: legal.roadEdges[0] as string }).state;
    }
    expect(actives.filter((_, i) => i % 2 === 0)).toEqual(['s0', 's1', 's2', 's2', 's1', 's0']);
  });

  it('§1.5 the second settlement pays one card per adjacent resource hex', () => {
    const s = playing(3);
    // After setup hands were cleared by `playing`; rebuild from a fresh run instead.
    const fresh = runSetup(newGame(3));
    for (const id of fresh.seatOrder) {
      const seat = seatOf(fresh, id);
      const cards = Object.values(seat.hand).reduce((a, n) => a + n, 0);
      const settlements = Object.entries(fresh.pieces.buildings).filter(([, b]) => b.seat === id);
      const lastVertex = settlements[settlements.length - 1]?.[0] ?? '';
      expect(settlements).toHaveLength(2);
      // Hands only come from the second settlement; at most 3 cards.
      expect(cards).toBeLessThanOrEqual(3);
      expect(topology().vertexHexes[lastVertex]).toBeDefined();
    }
    expect(s.turn.phase).toBe('PRE_ROLL');
  });

  it('§1.5 starting cards equal the non-desert hexes around the second settlement', () => {
    let s = newGame(2);
    const log: { seat: string; vertex: string }[] = [];
    let placed = 0;
    while (s.turn.phase === 'SETUP') {
      const seat = s.turn.activeSeat;
      const legal = getLegalActions(s, seat);
      if (legal.settlementVertices.length > 0) {
        const vertex = legal.settlementVertices[
          (placed * 11) % legal.settlementVertices.length
        ] as string;
        placed += 1;
        const before = seatOf(s, seat).hand;
        s = must(s, { type: 'SETUP_PLACE_SETTLEMENT', vertex }).state;
        if (placed > 2) {
          const expected = (topology().vertexHexes[vertex] ?? []).filter(
            (h) => TERRAIN_RESOURCE[s.board.hexes[h]?.terrain ?? 'desert'] !== null,
          ).length;
          const after = seatOf(s, seat).hand;
          const gained =
            Object.values(after).reduce((a, n) => a + n, 0) -
            Object.values(before).reduce((a, n) => a + n, 0);
          expect(gained).toBe(expected);
          log.push({ seat, vertex });
        }
      } else {
        s = must(s, { type: 'SETUP_PLACE_ROAD', edge: legal.roadEdges[0] as string }).state;
      }
    }
    expect(log).toHaveLength(2);
  });

  it('§1 rejects out-of-turn, too-close, occupied and unconnected placements', () => {
    const s = newGame(3);
    const legal = getLegalActions(s, 's0');
    const v = legal.settlementVertices[0] as string;
    expect(rejected(s, { type: 'SETUP_PLACE_SETTLEMENT', vertex: v }, 's1')).toBe('NOT_YOUR_TURN');
    expect(rejected(s, { type: 'SETUP_PLACE_ROAD', edge: topology().edges[0] as string })).toBe(
      'WRONG_PHASE',
    );
    const after = must(s, { type: 'SETUP_PLACE_SETTLEMENT', vertex: v }).state;
    const neighbour = topology().vertexNeighbours[v]?.[0] as string;
    expect(rejected(after, { type: 'SETUP_PLACE_SETTLEMENT', vertex: v })).toBe('WRONG_PHASE');
    const road = topology().edges.find(
      (e) => !(topology().edgeVertices[e] ?? ['', '']).includes(v),
    ) as string;
    expect(rejected(after, { type: 'SETUP_PLACE_ROAD', edge: road })).toBe('NOT_CONNECTED');
    const ok = must(after, {
      type: 'SETUP_PLACE_ROAD',
      edge: topology().vertexEdges[v]?.[0] as string,
    }).state;
    expect(rejected(ok, { type: 'SETUP_PLACE_SETTLEMENT', vertex: neighbour }, 's1')).toBe(
      'DISTANCE_RULE',
    );
    expect(rejected(ok, { type: 'SETUP_PLACE_SETTLEMENT', vertex: v }, 's1')).toBe('OCCUPIED');
    expect(rejected(ok, { type: 'SETUP_PLACE_SETTLEMENT', vertex: 'v99,99N' }, 's1')).toBe(
      'INVALID_LOCATION',
    );
  });

  it('§1.5 fixed-hand mode gives the same hand to everyone and no setup cards', () => {
    const s = newGame(3, { startingMode: 'fixedHand' });
    expect(seatOf(s, 's1').hand).toEqual({ brick: 2, lumber: 2, wool: 2, grain: 2, ore: 0 });
    const done = runSetup(s);
    expect(seatOf(done, 's1').hand).toEqual({ brick: 2, lumber: 2, wool: 2, grain: 2, ore: 0 });
  });
});

describe('rules §2 turn flow (dice-and-turns.md)', () => {
  it('must roll before main actions, and cannot roll twice', () => {
    const s = playing(3);
    expect(rejected(s, { type: 'END_TURN' })).toBe('MUST_ROLL_FIRST');
    expect(rejected(s, { type: 'BUY_DEV_CARD' })).toBe('MUST_ROLL_FIRST');
    expect(rejected(s, { type: 'ROLL_DICE' }, 's1')).toBe('NOT_YOUR_TURN');
    const rolled = must(s, { type: 'ROLL_DICE' }).state;
    if (rolled.turn.phase === 'MAIN') {
      expect(rejected(rolled, { type: 'ROLL_DICE' })).toBe('ALREADY_ROLLED');
    }
  });

  it('draws the dice from the generator: same state, same roll', () => {
    const s = playing(3);
    const a = must(s, { type: 'ROLL_DICE' });
    const b = must(s, { type: 'ROLL_DICE' });
    expect(a.events).toEqual(b.events);
    const dice = a.events.find((e) => e.type === 'DICE_ROLLED');
    expect(dice?.type === 'DICE_ROLLED' && dice.total).toBeGreaterThanOrEqual(2);
  });

  it('END_TURN passes to the next seat, resets flags and counts turns', () => {
    const s = mainPhase(playing(3));
    const next = must(s, { type: 'END_TURN' }).state;
    expect(next.turn.activeSeat).toBe('s1');
    expect(next.turn.phase).toBe('PRE_ROLL');
    expect(next.turn.diceRolled).toBe(false);
    expect(next.turn.turnNumber).toBe(s.turn.turnNumber + 1);
    const wrap = edit(next, (d) => {
      d.turn.activeSeat = 's2';
      d.turn.phase = 'MAIN';
    });
    expect(must(wrap, { type: 'END_TURN' }).state.turn.activeSeat).toBe('s0');
  });

  it('malformed actions and unknown seats are refused', () => {
    const s = playing(3);
    expect(applyAction(s, { type: 'NOPE' }, 's0')).toEqual({ ok: false, error: 'MALFORMED' });
    expect(applyAction(s, { type: 'ROLL_DICE', extra: 1 }, 's0')).toEqual({
      ok: false,
      error: 'MALFORMED',
    });
    expect(applyAction(s, { type: 'ROLL_DICE' }, 's3')).toEqual({
      ok: false,
      error: 'UNKNOWN_SEAT',
    });
  });

  it('never mutates its input and leaves state untouched on rejection', () => {
    const s = playing(3);
    const before = JSON.stringify(s);
    applyAction(s, { type: 'END_TURN' }, 's0');
    applyAction(s, { type: 'ROLL_DICE' }, 's0');
    expect(JSON.stringify(s)).toBe(before);
  });
});
