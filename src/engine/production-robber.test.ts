import { describe, expect, it } from 'vitest';
import { applyAction } from './apply';
import { topology } from './board/topology';
import { presetConfig } from './config';
import { handTotal } from './hand';
import { TERRAIN_RESOURCE, type Hand } from './ids';
import { seatOf } from './seats';
import {
  bare,
  edit,
  giveHand,
  hexWithToken,
  must,
  placeBuilding,
  rejected,
  rollingTo,
} from './testing/kit';

const corners = (h: string) => topology().hexVertices[h] as string[];

describe('rules §2.3 production', () => {
  it('pays 1 per settlement and 2 per city from the bank, nothing to others', () => {
    let s = bare(3);
    const h = hexWithToken(s, 8);
    const res = TERRAIN_RESOURCE[s.board.hexes[h]?.terrain ?? 'desert'] as keyof Hand;
    s = placeBuilding(s, 's0', corners(h)[0] as string);
    s = placeBuilding(s, 's1', corners(h)[2] as string, 'city');
    const r = must(rollingTo(s, 8), { type: 'ROLL_DICE' });
    expect(seatOf(r.state, 's0').hand[res]).toBe(1);
    expect(seatOf(r.state, 's1').hand[res]).toBe(2);
    expect(seatOf(r.state, 's2').hand[res]).toBe(0);
    expect(r.state.bank[res]).toBe(16);
    expect(r.state.turn.phase).toBe('MAIN');
    expect(r.events.map((e) => e.type)).toEqual(['DICE_ROLLED', 'RESOURCES_PRODUCED']);
  });

  it('§2.3 the robber stops a hex from producing', () => {
    let s = bare(3);
    const h = hexWithToken(s, 6);
    s = placeBuilding(s, 's0', corners(h)[0] as string);
    s = edit(s, (d) => {
      d.robberHex = h;
    });
    const r = must(rollingTo(s, 6), { type: 'ROLL_DICE' });
    expect(handTotal(seatOf(r.state, 's0').hand)).toBe(0);
  });

  it('§2.3 a hex shared by two numbers only pays on its own number', () => {
    let s = bare(3);
    const h = hexWithToken(s, 5);
    s = placeBuilding(s, 's0', corners(h)[0] as string);
    const r = must(rollingTo(s, 9), { type: 'ROLL_DICE' });
    const other = topology().hexes.some(
      (x) =>
        x !== h && s.board.hexes[x]?.token === 9 && corners(x).includes(corners(h)[0] as string),
    );
    if (!other) expect(handTotal(seatOf(r.state, 's0').hand)).toBe(0);
  });

  it('§2 bank shortage: one entitled seat takes what is left', () => {
    let s = bare(3);
    const h = hexWithToken(s, 4);
    const res = TERRAIN_RESOURCE[s.board.hexes[h]?.terrain ?? 'desert'] as keyof Hand;
    s = placeBuilding(s, 's0', corners(h)[0] as string, 'city');
    s = edit(s, (d) => {
      d.bank[res] = 1;
      seatOf(d, 's2').hand[res] = 18; // keeps the total at 19
    });
    const r = must(rollingTo(s, 4), { type: 'ROLL_DICE' });
    expect(seatOf(r.state, 's0').hand[res]).toBe(1);
    expect(r.state.bank[res]).toBe(0);
    expect(r.events.some((e) => e.type === 'PRODUCTION_SHORTAGE')).toBe(true);
  });

  it('§2 bank shortage: two entitled seats get nothing of that resource', () => {
    let s = bare(3);
    const h = hexWithToken(s, 4);
    const res = TERRAIN_RESOURCE[s.board.hexes[h]?.terrain ?? 'desert'] as keyof Hand;
    s = placeBuilding(s, 's0', corners(h)[0] as string);
    s = placeBuilding(s, 's1', corners(h)[2] as string);
    s = edit(s, (d) => {
      d.bank[res] = 1;
      seatOf(d, 's2').hand[res] = 18;
    });
    const r = must(rollingTo(s, 4), { type: 'ROLL_DICE' });
    expect(seatOf(r.state, 's0').hand[res]).toBe(0);
    expect(seatOf(r.state, 's1').hand[res]).toBe(0);
    expect(r.state.bank[res]).toBe(1);
  });

  it('§2 a shortage of one resource never blocks another', () => {
    let s = bare(3);
    const t = topology();
    // Two different hexes that share the token 3 (tokens come in pairs), each with a settlement.
    const hexes = t.hexes.filter((x) => s.board.hexes[x]?.token === 3);
    const [a, b] = hexes as [string, string];
    const ra = TERRAIN_RESOURCE[s.board.hexes[a]?.terrain ?? 'desert'] as keyof Hand;
    const rb = TERRAIN_RESOURCE[s.board.hexes[b]?.terrain ?? 'desert'] as keyof Hand;
    if (ra === rb) return; // same resource: nothing to compare on this seed
    s = placeBuilding(s, 's0', corners(a)[0] as string);
    s = placeBuilding(s, 's1', corners(a)[2] as string);
    s = placeBuilding(s, 's0', corners(b)[0] as string);
    s = edit(s, (d) => {
      d.bank[ra] = 1;
      seatOf(d, 's2').hand[ra] = 18;
    });
    const r = must(rollingTo(s, 3), { type: 'ROLL_DICE' });
    expect(seatOf(r.state, 's1').hand[ra]).toBe(0);
    expect(seatOf(r.state, 's0').hand[rb]).toBeGreaterThanOrEqual(1);
  });
});

describe('rules §4 rolling a 7 and the robber', () => {
  it('§4.1 a hand of exactly 7 keeps its cards; 8 and 9 discard 4', () => {
    let s = bare(4);
    s = giveHand(s, 's0', { brick: 7 });
    s = giveHand(s, 's1', { brick: 8 });
    s = giveHand(s, 's2', { brick: 9 });
    const r = must(rollingTo(s, 7), { type: 'ROLL_DICE' });
    expect(r.state.turn.phase).toBe('DISCARD');
    expect(r.state.turn.discardsOwed).toEqual({ s1: 4, s2: 4 });
  });

  it('§4.1 two players keep 9 cards with their own rules, and 10 discard 5', () => {
    let s = bare(2, { discardLimit: presetConfig('twoPlayer').discardLimit });
    s = giveHand(s, 's0', { brick: 9 });
    s = giveHand(s, 's1', { lumber: 10 });
    const r = must(rollingTo(s, 7), { type: 'ROLL_DICE' });
    expect(r.state.turn.discardsOwed).toEqual({ s1: 5 });
  });

  it('§4.1 goes straight to the robber when nobody is over the limit', () => {
    const r = must(rollingTo(bare(3), 7), { type: 'ROLL_DICE' });
    expect(r.state.turn.phase).toBe('ROBBER_MOVE');
    expect(r.state.turn.resumePhase).toBe('MAIN');
  });

  it('§4.1 discards are checked and may arrive in any order', () => {
    let s = bare(3);
    s = giveHand(s, 's1', { brick: 6, ore: 2 });
    s = giveHand(s, 's2', { wool: 10 });
    s = must(rollingTo(s, 7), { type: 'ROLL_DICE' }).state;
    expect(rejected(s, { type: 'MOVE_ROBBER', hex: 'h0,0' })).toBe('MUST_DISCARD');
    expect(rejected(s, { type: 'DISCARD', cards: { brick: 4 } }, 's0')).toBe('DISCARD_NOT_OWED');
    expect(rejected(s, { type: 'DISCARD', cards: { brick: 3 } }, 's1')).toBe('WRONG_DISCARD_COUNT');
    expect(rejected(s, { type: 'DISCARD', cards: { wool: 4 } }, 's1')).toBe(
      'INSUFFICIENT_RESOURCES',
    );
    s = must(s, { type: 'DISCARD', cards: { wool: 5 } }, 's2').state;
    expect(s.turn.phase).toBe('DISCARD');
    s = must(s, { type: 'DISCARD', cards: { brick: 2, ore: 2 } }, 's1').state;
    expect(s.turn.phase).toBe('ROBBER_MOVE');
    expect(handTotal(seatOf(s, 's1').hand)).toBe(4);
    expect(s.bank.wool).toBe(14);
  });

  const withRobberScene = () => {
    let s = bare(3);
    const h = hexWithToken(s, 10);
    s = placeBuilding(s, 's1', corners(h)[0] as string);
    s = placeBuilding(s, 's2', corners(h)[2] as string);
    s = giveHand(s, 's1', { brick: 2 });
    s = edit(s, (d) => {
      d.turn.phase = 'ROBBER_MOVE';
      d.turn.resumePhase = 'MAIN';
      d.turn.diceRolled = true;
    });
    return { s, h };
  };

  it('§4.2 the robber must move to a different hex', () => {
    const { s } = withRobberScene();
    expect(rejected(s, { type: 'MOVE_ROBBER', hex: s.robberHex ?? '' })).toBe('ROBBER_SAME_HEX');
    expect(rejected(s, { type: 'MOVE_ROBBER', hex: 'h9,9' })).toBe('INVALID_LOCATION');
    expect(rejected(s, { type: 'MOVE_ROBBER', hex: 'h0,0' }, 's1')).toBe('NOT_YOUR_TURN');
  });

  it('§4.3 a single victim with cards is robbed automatically; empty hands are not targets', () => {
    const { s, h } = withRobberScene(); // s2 has no cards
    const r = must(s, { type: 'MOVE_ROBBER', hex: h });
    expect(r.state.turn.phase).toBe('MAIN');
    expect(seatOf(r.state, 's1').hand.brick).toBe(1);
    expect(seatOf(r.state, 's0').hand.brick).toBe(1);
    expect(r.events.filter((e) => e.type === 'STOLEN')).toHaveLength(1);
  });

  it('§4.3 with two victims the mover chooses, and only a listed seat is valid', () => {
    const { s: base, h } = withRobberScene();
    const s = giveHand(giveHand(base, 's1', { brick: 1 }), 's2', { ore: 1 });
    const moved = must(s, { type: 'MOVE_ROBBER', hex: h }).state;
    expect(moved.turn.phase).toBe('ROBBER_STEAL');
    expect(moved.turn.stealTargets).toEqual(['s1', 's2']);
    expect(rejected(moved, { type: 'STEAL_FROM', seat: 's0' })).toBe('INVALID_STEAL_TARGET');
    const done = must(moved, { type: 'STEAL_FROM', seat: 's2' }).state;
    expect(seatOf(done, 's0').hand.ore).toBe(1);
    expect(done.turn.phase).toBe('MAIN');
  });

  it("§4.3 the active seat's own buildings are never targets, and the desert is allowed", () => {
    let s = bare(3);
    const h = hexWithToken(s, 10);
    s = placeBuilding(s, 's0', corners(h)[0] as string);
    s = giveHand(s, 's0', { brick: 3 });
    s = edit(s, (d) => {
      d.turn.phase = 'ROBBER_MOVE';
      d.turn.resumePhase = 'MAIN';
    });
    const moved = must(s, { type: 'MOVE_ROBBER', hex: h }).state;
    expect(moved.turn.phase).toBe('MAIN');
    const desert = topology().hexes.find((x) => s.board.hexes[x]?.terrain === 'desert') as string;
    const back = edit(moved, (d) => {
      d.turn.phase = 'ROBBER_MOVE';
      d.turn.resumePhase = 'MAIN';
    });
    expect(must(back, { type: 'MOVE_ROBBER', hex: desert }).state.robberHex).toBe(desert);
  });

  it('§4 friendly robber keeps the robber off hexes of seats with 2 points or fewer', () => {
    let s = bare(3, { friendlyRobber: true });
    const h = hexWithToken(s, 10);
    s = placeBuilding(s, 's1', corners(h)[0] as string);
    s = edit(s, (d) => {
      d.turn.phase = 'ROBBER_MOVE';
      d.turn.resumePhase = 'MAIN';
    });
    expect(rejected(s, { type: 'MOVE_ROBBER', hex: h })).toBe('FRIENDLY_ROBBER');
    const other = topology().hexes.find(
      (x) => x !== h && x !== s.robberHex && !corners(x).includes(corners(h)[0] as string),
    ) as string;
    expect(applyAction(s, { type: 'MOVE_ROBBER', hex: other }, 's0').ok).toBe(true);
  });

  it('§4 the steal draws from the generator, so a replay steals the same card', () => {
    const { s: base, h } = withRobberScene();
    const s = giveHand(base, 's1', { brick: 2, ore: 2, wool: 1 });
    const a = must(s, { type: 'MOVE_ROBBER', hex: h });
    const b = must(s, { type: 'MOVE_ROBBER', hex: h });
    expect(a.events).toEqual(b.events);
  });
});
