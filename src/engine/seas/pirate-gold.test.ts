import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { applyAction } from '../apply';
import { hintsFromView } from '../hints';
import { RESOURCES, type DevCardType, type HexId, type Resource, type SeatId } from '../ids';
import { checkInvariants } from '../invariants';
import { factsOf } from '../placement';
import { projectEventFor, projectFor } from '../project';
import type { Action } from '../schemas';
import { seatOf } from '../seats';
import type { GameState } from '../types';
import { defined } from '../util';
import { edit, giveHand, must, placeBuilding, rejected, rollingTo } from '../testing/kit';
import {
  endsOf,
  islands,
  placeShips,
  sailing,
  seasGame,
  settle,
  topo,
  touchesLand,
} from '../testing/seas-kit';
import { legalPirateHexes, pirateVictims } from './ships';

/** The pirate and the gold fields (rulebook 2025 page 2, publisher FAQ, rulings XR-01 and XR-02). */
const preRoll = (s: GameState) =>
  edit(s, (d) => {
    d.turn.phase = 'PRE_ROLL';
    d.turn.diceRolled = false;
  });
const roll = (s: GameState, total: number) =>
  must(rollingTo(preRoll(s), total), { type: 'ROLL_DICE' });
const sevenRolled = (s: GameState) => roll(s, 7).state;
const seaHexes = (s: GameState) => [...(s.board.sea ?? [])].sort();
const cards = (s: GameState, seat: SeatId) =>
  RESOURCES.reduce((n, r) => n + seatOf(s, seat).hand[r], 0);

/** A sea hex with land beside it, and its sides and corners. */
function coastalSea(s: GameState) {
  const hex = defined(
    seaHexes(s).find((h) => defined(topo(s).hexVertices[h]).some((v) => touchesLand(s, v))),
  );
  const edges = defined(topo(s).hexEdges[hex]);
  const shore = defined(defined(topo(s).hexVertices[hex]).find((v) => touchesLand(s, v)));
  return { hex, edges, shore };
}

const withKnight = (s: GameState): GameState =>
  edit(s, (d) => {
    const card: DevCardType = 'knight';
    seatOf(d, s.turn.activeSeat).devCards.push({ type: card, boughtOnTurn: 1, played: false });
    d.devDeck.splice(d.devDeck.indexOf(card), 1);
  });

describe('a 7: the robber or the pirate', () => {
  it('lets the player move either one, but only one', () => {
    const s = sevenRolled(sailing());
    const hints = hintsFromView(projectFor(s, 's0'));
    expect(hints.robberHexes.length).toBeGreaterThan(0);
    expect(hints.pirateHexes.length).toBeGreaterThan(0);
    const sea = defined(seaHexes(s)[0]);
    const pirate = must(s, { type: 'MOVE_PIRATE', hex: sea }).state;
    expect(pirate.pirateHex).toBe(sea);
    expect(pirate.robberHex).toBe(s.robberHex);
    expect(pirate.turn.phase).toBe('MAIN');
    const land = defined(hints.robberHexes[0]);
    expect(rejected(pirate, { type: 'MOVE_ROBBER', hex: land })).toBe('WRONG_PHASE');
    const robber = must(s, { type: 'MOVE_ROBBER', hex: land }).state;
    expect(rejected(robber, { type: 'MOVE_PIRATE', hex: sea })).toBe('WRONG_PHASE');
  });

  it('lets the pirate go to any other sea hex or to the edge of the map, never onto land', () => {
    const s = edit(sevenRolled(sailing()), (d) => void (d.pirateHex = defined(d.board.sea?.[0])));
    expect(legalPirateHexes(factsOf(s), 's0')).toEqual([
      ...seaHexes(s).filter((h) => h !== s.pirateHex),
      null,
    ]);
    for (const hex of topo(s).landHexes)
      expect(rejected(s, { type: 'MOVE_PIRATE', hex })).toBe('INVALID_LOCATION');
    expect(rejected(s, { type: 'MOVE_PIRATE', hex: 'h40,40' })).toBe('INVALID_LOCATION');
    expect(must(s, { type: 'MOVE_PIRATE', hex: null }).state.pirateHex).toBeNull();
  });

  it('must move: neither piece may stay where it stands', () => {
    const s = sevenRolled(sailing());
    const sea = defined(seaHexes(s)[0]);
    const at = edit(s, (d) => void (d.pirateHex = sea));
    expect(applyAction(at, { type: 'MOVE_PIRATE', hex: sea }, 's0').ok).toBe(false);
    expect(applyAction(s, { type: 'MOVE_PIRATE', hex: null }, 's0').ok).toBe(false);
    expect(applyAction(s, { type: 'MOVE_ROBBER', hex: s.robberHex }, 's0').ok).toBe(false);
  });

  it('never lets the robber go to sea', () => {
    const s = sevenRolled(sailing());
    for (const hex of seaHexes(s))
      expect(applyAction(s, { type: 'MOVE_ROBBER', hex }, 's0').ok).toBe(false);
  });

  it('is the choice of the player on turn alone', () => {
    const s = sevenRolled(sailing());
    const hex = defined(seaHexes(s)[0]);
    expect(rejected(s, { type: 'MOVE_PIRATE', hex }, 's1')).toBe('NOT_YOUR_TURN');
  });

  it.each(['PRE_ROLL', 'MAIN'] as const)(
    'gives the same choice to a Knight played in %s',
    (phase) => {
      const base = withKnight(giveHand(sailing(), 's0', { ore: 9 }));
      const s = phase === 'MAIN' ? base : preRoll(base);
      const played = must(s, { type: 'PLAY_KNIGHT' }).state;
      expect(played.turn.phase).toBe('ROBBER_MOVE');
      expect(cards(played, 's0')).toBe(9);
      const after = must(played, { type: 'MOVE_PIRATE', hex: defined(seaHexes(s)[0]) }).state;
      expect(after.turn.phase).toBe(phase);
    },
  );
});

describe('who the pirate robs', () => {
  const put = (s: GameState, hex: HexId | null) =>
    must(sevenRolled(s), { type: 'MOVE_PIRATE', hex });
  const stock = (s: GameState) => giveHand(giveHand(s, 's1', { ore: 2 }), 's2', { wool: 2 });

  it('takes 1 random card from the owner of a ship on that hex', () => {
    const base = sailing();
    const { hex, edges } = coastalSea(base);
    const r = put(stock(placeShips(base, 's1', [defined(edges[0])])), hex);
    expect(cards(r.state, 's1')).toBe(1);
    expect(cards(r.state, 's0')).toBe(1);
    expect(cards(r.state, 's2')).toBe(2);
  });

  it('does not rob the owner of a coastal settlement without a ship there', () => {
    const base = sailing();
    const { hex, edges, shore } = coastalSea(base);
    const far = defined(edges.find((x) => !endsOf(base, x).includes(shore)));
    const s = stock(placeShips(settle(base, 's2', shore), 's1', [far]));
    const r = put(s, hex);
    expect(cards(r.state, 's2')).toBe(2);
    expect(cards(r.state, 's1')).toBe(1);
    expect(r.state.turn.phase).toBe('MAIN');
    const onlyTown = put(stock(settle(base, 's2', shore)), hex);
    expect(cards(onlyTown.state, 's0')).toBe(0);
    expect(onlyTown.state.turn.phase).toBe('MAIN');
  });

  it('does not count a ship that only touches a corner of the hex', () => {
    const base = sailing();
    const { hex, edges } = coastalSea(base);
    const corners = defined(topo(base).hexVertices[hex]);
    const outward = corners
      .flatMap((v) => topo(base).vertexEdges[v] ?? [])
      .find((x) => !edges.includes(x) && topo(base).seaEdges.has(x));
    const r = put(stock(placeShips(base, 's1', [defined(outward)])), hex);
    expect(cards(r.state, 's1')).toBe(2);
  });

  it('robs nobody at the edge of the map', () => {
    const base = edit(sailing(), (d) => void (d.pirateHex = defined(d.board.sea?.[0])));
    const r = put(stock(placeShips(base, 's1', [defined(coastalSea(base).edges[0])])), null);
    expect(cards(r.state, 's1')).toBe(2);
    expect(r.state.turn.phase).toBe('MAIN');
  });

  it('robs nobody when the only ships there are the mover’s own, or their owners have no cards', () => {
    const base = sailing();
    const { hex, edges } = coastalSea(base);
    const s = stock(placeShips(placeShips(base, 's0', [defined(edges[0])]), 's1', []));
    expect(cards(put(s, hex).state, 's0')).toBe(0);
    const empty = placeShips(base, 's1', [defined(edges[0])]);
    expect(put(empty, hex).state.turn.phase).toBe('MAIN');
  });

  it('lets the mover choose one of several ship owners', () => {
    const base = sailing();
    const { hex, edges } = coastalSea(base);
    const s = stock(
      placeShips(placeShips(base, 's1', [defined(edges[0])]), 's2', [defined(edges[3])]),
    );
    const r = put(s, hex);
    expect(r.state.turn.phase).toBe('ROBBER_STEAL');
    expect(r.state.turn.stealTargets).toEqual(['s1', 's2']);
    expect(rejected(r.state, { type: 'STEAL_FROM', seat: 's0' })).toBe('INVALID_STEAL_TARGET');
    const taken = must(r.state, { type: 'STEAL_FROM', seat: 's2' }).state;
    expect(cards(taken, 's2')).toBe(1);
    expect(cards(taken, 's1')).toBe(2);
    expect(taken.turn.phase).toBe('MAIN');
  });

  it('keeps the stolen card secret from the third player', () => {
    const base = sailing();
    const { hex, edges } = coastalSea(base);
    const r = put(stock(placeShips(base, 's1', [defined(edges[0])])), hex);
    const stolen = defined(r.events.find((x) => x.type === 'STOLEN'));
    expect(projectEventFor(stolen, 's2')).not.toHaveProperty('card');
    expect(projectEventFor(stolen, 'public')).not.toHaveProperty('card');
    expect(projectEventFor(stolen, 's1')).toHaveProperty('card', 'ore');
    const view = projectFor(r.state, 's2');
    expect(view.seats.s1).not.toHaveProperty('hand');
    expect(view.seats.s0?.handCount).toBe(1);
    expect(view.me?.hand.wool).toBe(2);
    expect(view.me?.hand.ore).toBe(0);
  });

  it('leaves the robber to rob owners of buildings only, not of ships', () => {
    const base = sailing();
    const { edges, shore } = coastalSea(base);
    const land = defined((topo(base).vertexHexes[shore] ?? []).find((h) => topo(base).isLand[h]));
    const s = stock(placeShips(settle(base, 's2', shore), 's1', [defined(edges[0])]));
    const r = must(sevenRolled(s), { type: 'MOVE_ROBBER', hex: land }).state;
    expect(cards(r, 's2')).toBe(1);
    expect(cards(r, 's1')).toBe(2);
  });

  it('robs exactly the other players with a ship on a side of the hex and a card (any position)', async () => {
    const base = sailing();
    const sides = [...new Set(seaHexes(base).flatMap((h) => topo(base).hexEdges[h] ?? []))];
    await fc.assert(
      fc.property(
        fc.uniqueArray(fc.nat(sides.length - 1), { maxLength: 12 }),
        fc.nat(seaHexes(base).length - 1),
        fc.array(fc.boolean(), { minLength: 3, maxLength: 3 }),
        (picks, at, hasCards) => {
          let s = base;
          picks.forEach((p, i) => {
            s = placeShips(s, defined((['s0', 's1', 's2'] as const)[i % 3]), [defined(sides[p])]);
          });
          (['s0', 's1', 's2'] as const).forEach((id, i) => {
            if (hasCards[i]) s = giveHand(s, id, { ore: 1 });
          });
          const hex = defined(seaHexes(s)[at]);
          const expected = (['s1', 's2'] as const).filter(
            (id) =>
              hasCards[id === 's1' ? 1 : 2] === true &&
              (topo(s).hexEdges[hex] ?? []).some((x) => s.pieces.ships?.[x] === id),
          );
          expect(pirateVictims(factsOf(s), hex, 's0')).toEqual(expected);
        },
      ),
      { numRuns: 150 },
    );
  });
});

/**
 * One gold field with the number 5 and no other number anywhere, so that a 5 pays gold and nothing else. `spots` are
 * three of its corners that keep the distance rule.
 */
function goldBoard(n: 3 | 4 = 3) {
  const s = sailing(n);
  const gold = defined(topo(s).landHexes.find((h) => s.board.hexes[h]?.terrain === 'gold'));
  const elsewhere = defined(
    topo(s).landHexes.find((h) => h !== gold && s.board.hexes[h]?.terrain !== 'gold'),
  );
  const state = edit(s, (d) => {
    for (const [h, cell] of Object.entries(d.board.hexes)) cell.token = h === gold ? 5 : null;
    d.robberHex = elsewhere;
  });
  const corners = defined(topo(s).hexVertices[gold]);
  return { state, gold, spots: [0, 2, 4].map((i) => defined(corners[i])) };
}
const owedBy = (s: GameState) =>
  Object.fromEntries(
    (projectFor(s, 'public').turn.questions ?? []).flatMap((q) =>
      q.kind === 'gold' ? [[q.seat, q.count]] : [],
    ),
  );
const choose = (s: GameState, seat: SeatId, take: Partial<Record<Resource, number>>) =>
  must(s, { type: 'CHOOSE_GOLD', cards: take }, seat);

/** s0 and s1 have a settlement and a city on the gold field. */
function goldFor(active: SeatId = 's0') {
  const g = goldBoard();
  let state = placeBuilding(g.state, 's0', defined(g.spots[0]));
  state = placeBuilding(state, 's1', defined(g.spots[1]), 'city');
  return { ...g, state: edit(state, (d) => void (d.turn.activeSeat = active)) };
}

describe('gold fields', () => {
  it('lets a settlement take 1 card of its owner’s choice, and a city 2', () => {
    const { state } = goldFor();
    const s = roll(state, 5).state;
    expect(s.turn.phase).toBe('DECIDE');
    expect(owedBy(s)).toEqual({ s0: 1, s1: 2 });
    expect(cards(s, 's0') + cards(s, 's1')).toBe(0);
    const done = choose(choose(s, 's0', { ore: 1 }).state, 's1', { brick: 1, wool: 1 }).state;
    expect(seatOf(done, 's0').hand.ore).toBe(1);
    expect(seatOf(done, 's1').hand).toMatchObject({ brick: 1, wool: 1 });
    expect(done.bank).toMatchObject({ ore: 18, brick: 18, wool: 18 });
    expect(done.turn.phase).toBe('MAIN');
    expect(checkInvariants(done)).toEqual([]);
  });

  it.each(RESOURCES)('allows a city to take two of the same: %s', (r) => {
    const s = roll(goldFor().state, 5).state;
    expect(seatOf(choose(s, 's1', { [r]: 2 }).state, 's1').hand[r]).toBe(2);
  });

  it('lets several players choose at the same time, in any order', () => {
    const s = roll(goldFor().state, 5).state;
    const done = choose(choose(s, 's1', { ore: 2 }).state, 's0', { ore: 1 }).state;
    expect(done.turn.phase).toBe('MAIN');
    expect(done.bank.ore).toBe(16);
  });

  it('adds up several buildings of one player', () => {
    const g = goldBoard();
    let state = placeBuilding(g.state, 's2', defined(g.spots[0]));
    state = placeBuilding(state, 's2', defined(g.spots[1]), 'city');
    expect(owedBy(roll(state, 5).state)).toEqual({ s2: 3 });
  });

  it('pays nothing with the robber on the gold field', () => {
    const { state, gold } = goldFor();
    const r = roll(
      edit(state, (d) => void (d.robberHex = gold)),
      5,
    );
    expect(r.state.turn.phase).toBe('MAIN');
    expect(r.state.turn.flow).toBeUndefined();
    expect(cards(r.state, 's0') + cards(r.state, 's1')).toBe(0);
  });

  it('is not stopped by the pirate beside it', () => {
    const { state, gold } = goldFor();
    const sea = defined(
      (topo(state).hexNeighbours[gold] ?? []).find((h) => !topo(state).isLand[h]),
    );
    const s = roll(
      edit(state, (d) => void (d.pirateHex = sea)),
      5,
    ).state;
    expect(owedBy(s)).toEqual({ s0: 1, s1: 2 });
  });

  it('refuses the wrong number of cards', () => {
    const s = roll(goldFor().state, 5).state;
    const answer = (take: Partial<Record<Resource, number>>, seat: SeatId) =>
      applyAction(s, { type: 'CHOOSE_GOLD', cards: take }, seat).ok;
    expect(answer({}, 's0')).toBe(false);
    expect(answer({ ore: 2 }, 's0')).toBe(false);
    expect(answer({ ore: 1, wool: 1 }, 's0')).toBe(false);
    expect(answer({ ore: 1 }, 's1')).toBe(false);
    expect(answer({ ore: 3 }, 's1')).toBe(false);
  });

  it('refuses an answer from somebody who was not asked, a second answer, and one with no question', () => {
    const s = roll(goldFor().state, 5).state;
    expect(rejected(s, { type: 'CHOOSE_GOLD', cards: { ore: 1 } }, 's2')).toBe('NOT_ASKED');
    const one = choose(s, 's0', { ore: 1 }).state;
    expect(rejected(one, { type: 'CHOOSE_GOLD', cards: { ore: 1 } }, 's0')).toBe('NOT_ASKED');
    expect(rejected(sailing(), { type: 'CHOOSE_GOLD', cards: { ore: 1 } }, 's0')).toBe(
      'WRONG_PHASE',
    );
  });

  it('lets nobody do anything else until all have chosen', () => {
    const { state } = goldFor();
    const rich = withKnight(
      giveHand(state, 's0', { brick: 4, lumber: 4, wool: 4, grain: 4, ore: 3 }),
    );
    let s = choose(roll(rich, 5).state, 's0', { ore: 1 }).state;
    const edge = defined(topo(s).edges.find((x) => topo(s).seaEdges.has(x)));
    const tries: Action[] = [
      { type: 'END_TURN' },
      { type: 'ROLL_DICE' },
      { type: 'BUY_DEV_CARD' },
      { type: 'PLAY_KNIGHT' },
      { type: 'BUILD_SHIP', edge },
      { type: 'BUILD_ROAD', edge },
      { type: 'MOVE_PIRATE', hex: null },
      { type: 'BANK_TRADE', give: 'brick', giveCount: 4, take: 'ore' },
      { type: 'PROPOSE_TRADE', give: { brick: 1 }, want: { ore: 1 }, to: ['s1'] },
    ];
    for (const action of tries)
      for (const seat of ['s0', 's1', 's2'] as const)
        expect(applyAction(s, action, seat).ok, `${action.type} by ${seat}`).toBe(false);
    s = choose(s, 's1', { ore: 2 }).state;
    expect(applyAction(s, { type: 'END_TURN' }, 's0').ok).toBe(true);
  });

  it('shows everybody who has to choose how many, and no hand of anybody else', () => {
    const start = giveHand(goldFor().state, 's1', { grain: 3 });
    const s = roll(start, 5).state;
    for (const viewer of ['s0', 's1', 's2', 'public'] as const) {
      const view = projectFor(s, viewer);
      expect(view.turn.questions).toEqual([
        { kind: 'gold', seat: 's0', count: 1 },
        { kind: 'gold', seat: 's1', count: 2 },
      ]);
      for (const seat of Object.values(view.seats)) expect(seat).not.toHaveProperty('hand');
      expect(view).not.toHaveProperty('rng');
      expect(view.turn).not.toHaveProperty('flow');
      if (viewer !== 's1') expect(view.me?.hand.grain ?? 0).toBe(0);
    }
    expect(hintsFromView(projectFor(s, 's1')).questions).toHaveLength(1);
    expect(hintsFromView(projectFor(s, 's2')).questions).toHaveLength(0);
    expect(hintsFromView(projectFor(s, 's2')).waitingFor).toEqual(['s0', 's1']);
  });
});

/** The bank keeps only these cards; s2 holds the rest. */
function bankKeeps(s: GameState, keep: Partial<Record<Resource, number>>): GameState {
  return giveHand(s, 's2', Object.fromEntries(RESOURCES.map((r) => [r, 19 - (keep[r] ?? 0)])));
}

describe('gold when the bank runs short', () => {
  it('lets everybody choose at once only if there is enough of every kind for all (XR-01)', () => {
    const plenty = roll(
      bankKeeps(goldFor().state, { brick: 3, lumber: 3, wool: 3, grain: 3, ore: 3 }),
      5,
    );
    expect(owedBy(plenty.state)).toEqual({ s0: 1, s1: 2 });
    const short = roll(
      bankKeeps(goldFor().state, { brick: 3, lumber: 3, wool: 3, grain: 3, ore: 2 }),
      5,
    );
    expect(owedBy(short.state)).toEqual({ s0: 1 });
  });

  it.each([
    ['s0', 's0'],
    ['s1', 's1'],
    ['s2', 's0'],
  ] as const)('asks one after the other in turn order when %s rolled (XR-01)', (active, first) => {
    const s = roll(bankKeeps(goldFor(active).state, { ore: 1, wool: 2 }), 5).state;
    expect(Object.keys(owedBy(s))).toEqual([first]);
    const second = first === 's0' ? 's1' : 's0';
    expect(rejected(s, { type: 'CHOOSE_GOLD', cards: { wool: 1 } }, second)).toBe('NOT_ASKED');
  });

  it('refuses a card the bank no longer has', () => {
    const s = roll(bankKeeps(goldFor().state, { ore: 1, wool: 2 }), 5).state;
    const one = choose(s, 's0', { ore: 1 }).state;
    expect(rejected(one, { type: 'CHOOSE_GOLD', cards: { ore: 1, wool: 1 } }, 's1')).toBe(
      'BANK_EMPTY',
    );
    expect(choose(one, 's1', { wool: 2 }).state.turn.phase).toBe('MAIN');
  });

  it('gives what there is when the bank holds fewer cards than owed (XR-02)', () => {
    const s = roll(bankKeeps(goldFor().state, { ore: 2 }), 5).state;
    const one = choose(s, 's0', { ore: 1 }).state;
    expect(owedBy(one)).toEqual({ s1: 1 });
    const two = choose(one, 's1', { ore: 1 }).state;
    expect(two.turn.phase).toBe('MAIN');
    expect(checkInvariants(two)).toEqual([]);
  });

  it('asks nobody when the bank is empty, and the turn goes on (XR-02)', () => {
    const s = roll(bankKeeps(goldFor().state, {}), 5).state;
    expect(s.turn.phase).toBe('MAIN');
    expect(s.turn.flow).toBeUndefined();
    const used = choose(roll(bankKeeps(goldFor().state, { ore: 1 }), 5).state, 's0', { ore: 1 });
    expect(used.state.turn.phase).toBe('MAIN');
  });

  it('hands out as much as the bank has, and nobody gets stuck (any bank, any buildings)', async () => {
    const base = goldBoard();
    await fc.assert(
      fc.property(
        fc.record(Object.fromEntries(RESOURCES.map((r) => [r, fc.nat(3)]))),
        fc.array(fc.constantFrom('none', 'settlement', 'city'), { minLength: 3, maxLength: 3 }),
        fc.constantFrom<SeatId>('s0', 's1', 's2'),
        (bank, kinds, active) => {
          let s = base.state;
          let owed = 0;
          kinds.forEach((kind, i) => {
            if (kind === 'none') return;
            s = placeBuilding(
              s,
              defined((['s0', 's1', 's2'] as const)[i]),
              defined(base.spots[i]),
              kind,
            );
            owed += kind === 'city' ? 2 : 1;
          });
          // Whoever drains the bank holds the cards; the number of cards in hands does not matter for a 5.
          s = bankKeeps(
            edit(s, (d) => void (d.turn.activeSeat = active)),
            bank,
          );
          const inBank = RESOURCES.reduce((n, r) => n + s.bank[r], 0);
          const before = cards(s, 's0') + cards(s, 's1') + cards(s, 's2');
          let after = roll(s, 5).state;
          for (let i = 0; i < 3 && after.turn.phase === 'DECIDE'; i += 1) {
            const [seat, count] = defined(Object.entries(owedBy(after))[0]);
            const take: Partial<Record<Resource, number>> = {};
            const stock = { ...after.bank };
            for (let k = 0; k < count; k += 1) {
              const r = defined(RESOURCES.find((x) => stock[x] > 0));
              stock[r] -= 1;
              take[r] = (take[r] ?? 0) + 1;
            }
            after = choose(after, seat as SeatId, take).state;
          }
          expect(after.turn.phase).toBe('MAIN');
          const got = cards(after, 's0') + cards(after, 's1') + cards(after, 's2') - before;
          expect(got).toBe(Math.min(owed, inBank));
          expect(checkInvariants(after)).toEqual([]);
        },
      ),
      { numRuns: 60 },
    );
  });
});

describe('gold in scenario 1', () => {
  it.each([3, 4] as const)('is never part of the opening with %i players', (n) => {
    const main = defined(islands(n).M);
    for (let i = 0; i < 50; i += 1) {
      const s = seasGame(n, `gold-${i}`);
      for (const h of main) expect(s.board.hexes[h]?.terrain).not.toBe('gold');
    }
  });
});
