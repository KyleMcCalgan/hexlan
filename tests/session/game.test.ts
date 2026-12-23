import { describe, expect, it } from 'vitest';
import {
  getLegalActions,
  hashView,
  presetConfig,
  splitView,
  type Action,
  type GameState,
  type GameView,
  type SeatId,
} from '../../src/engine';
import { edit, giveHand, placeBuilding, spread } from '../../src/engine/testing/kit';
import { decode } from '../../src/protocol';
import { ClientSession, type GameSession } from '../../src/session';
import { newTable, type Table } from '../kit/session-kit';

/** The game flow through the real sessions over the in-memory network (S1-M5). */
async function startedTable(players = ['Bo', 'Cy']) {
  const t = await newTable({
    players,
    config: { ...presetConfig('standard', 3), seatOrderMode: 'lobby' },
  });
  for (const c of t.clients) await c.setReady(true);
  t.network.flush();
  await t.host.setReady(true);
  expect(await t.host.start()).toEqual({ ok: true });
  t.network.flush();
  return t;
}

/** The host's private engine, read by tests only to pick legal moves and to stage a finish. */
const engineOf = (t: Table): GameState => (t.host as unknown as { engine: GameState }).engine;
const setEngine = (t: Table, state: GameState): void => {
  (t.host as unknown as { engine: GameState }).engine = state;
};

const sessionOf = (t: Table, seat: SeatId): GameSession =>
  seat === 's0' ? t.host : (t.clients[Number(seat.slice(1)) - 1] as GameSession);

async function act(t: Table, who: GameSession, action: Action) {
  const p = who.act(action);
  t.network.flush();
  return p;
}

/** Plays the opening through the sessions: each seat takes a legal spot offered to it. */
async function playOpening(t: Table): Promise<void> {
  for (let i = 0; i < 40 && engineOf(t).turn.phase === 'SETUP'; i += 1) {
    const seat = engineOf(t).turn.activeSeat;
    const legal = getLegalActions(engineOf(t), seat);
    const action: Action =
      legal.settlementVertices.length > 0
        ? {
            type: 'SETUP_PLACE_SETTLEMENT',
            vertex: legal.settlementVertices[(i * 5) % legal.settlementVertices.length] as string,
          }
        : { type: 'SETUP_PLACE_ROAD', edge: legal.roadEdges[0] as string };
    expect(await act(t, sessionOf(t, seat), action)).toMatchObject({ ok: true });
  }
}

describe('game start', () => {
  it('gives every seat its own view, and the host keeps the engine to itself', async () => {
    const t = await startedTable();
    expect(t.host.status.get()).toBe('playing');
    for (const c of t.clients) expect(c.status.get()).toBe('playing');
    const hostView = t.host.game.get() as GameView;
    expect(hostView.forSeat).toBe('s0');
    expect(hostView.me).toBeDefined();
    t.clients.forEach((c, i) => {
      const v = c.game.get() as GameView;
      expect(v.forSeat).toBe(`s${i + 1}`);
      expect(v.board).toEqual(hostView.board);
      expect(v.seatOrder).toEqual(hostView.seatOrder);
      expect(v.stateVersion).toBe(0);
      expect(JSON.stringify(v)).not.toContain('"devDeck"');
      expect(JSON.stringify(v)).not.toContain('"rng"');
      expect(JSON.stringify(v).match(/"hand"/g)?.length).toBe(1); // its own, nobody else's
    });
  });

  it('lets the opening be played from every seat, ending with s0 to roll', async () => {
    const t = await startedTable();
    await playOpening(t);
    const v = t.host.game.get() as GameView;
    expect(v.turn).toMatchObject({ phase: 'PRE_ROLL', activeSeat: 's0', turnNumber: 1 });
    for (const c of t.clients) {
      const cv = c.game.get() as GameView;
      expect(cv.stateVersion).toBe(v.stateVersion);
      expect(Object.keys(cv.pieces.buildings)).toEqual(Object.keys(v.pieces.buildings));
      expect(cv.turn).toEqual(v.turn);
    }
  });

  it('keeps each client view identical to the projection the host holds for it', async () => {
    const t = await startedTable();
    await playOpening(t);
    for (const c of t.clients) {
      const cv = c.game.get() as GameView;
      expect(splitView(cv).statics.forSeat).toBe(c.mySeat.get());
      // The host recomputes the same view from its engine: the hashes must agree.
      const fromHost = (await import('../../src/engine')).projectFor(engineOf(t), cv.forSeat);
      expect(hashView(cv)).toBe(hashView(fromHost));
    }
  });
});

describe('actions', () => {
  it('refuses a client acting out of turn with the engine reason, and changes nothing', async () => {
    const t = await startedTable();
    const before = t.host.game.get()?.stateVersion;
    expect(await act(t, t.clients[0] as GameSession, { type: 'ROLL_DICE' })).toEqual({
      ok: false,
      reason: 'NOT_YOUR_TURN',
    });
    expect(t.host.game.get()?.stateVersion).toBe(before);
  });

  it('refuses the host the same way', async () => {
    const t = await startedTable();
    expect(await act(t, t.host, { type: 'END_TURN' })).toEqual({
      ok: false,
      reason: 'WRONG_PHASE',
    });
  });

  it('delivers events in version order to every seat, redacted for it', async () => {
    const t = await startedTable();
    await playOpening(t);
    expect(await act(t, t.host, { type: 'ROLL_DICE' })).toMatchObject({ ok: true });
    for (const s of [t.host, ...t.clients]) {
      const log = s.events.get();
      expect(log.some((e) => e.type === 'SETUP_PLACED')).toBe(true);
      expect(log.some((e) => e.type === 'DICE_ROLLED')).toBe(true);
      const versions = log.map((e) => e.version);
      expect([...versions].sort((a, b) => a - b)).toEqual(versions);
      expect(versions.at(-1)).toBe(t.host.game.get()?.stateVersion);
    }
  });

  it('takes the actor from the connection: a client cannot act as someone else', async () => {
    const t = await startedTable();
    await playOpening(t);
    // s2 sends a perfectly valid ROLL_DICE while it is s0's turn: it is judged as s2.
    expect(await act(t, t.clients[1] as GameSession, { type: 'ROLL_DICE' })).toEqual({
      ok: false,
      reason: 'NOT_YOUR_TURN',
    });
  });

  it('answers a resent action id from memory instead of applying it twice', async () => {
    const t = await startedTable();
    const client = t.clients[0] as ClientSession;
    const link = (
      client as unknown as {
        link: { send(text: string): unknown; onMessage(cb: (t: string) => void): void };
      }
    ).link;
    const sent: string[] = [];
    const received: string[] = [];
    const original = link.send.bind(link);
    link.send = (text: string) => {
      sent.push(text);
      return original(text);
    };
    link.onMessage((text) => received.push(text));
    await playOpening(t);
    const firstAction = sent.find((s) => s.includes('"ACTION"')) as string;
    const id = (decode(firstAction, 'client') as { ok: true; value: { d: { actionId: string } } })
      .value.d.actionId;
    const version = t.host.game.get()?.stateVersion;
    received.length = 0;
    link.send(firstAction);
    t.network.flush();
    expect(t.host.game.get()?.stateVersion).toBe(version);
    const reply = received
      .map((r) => decode(r, 'host'))
      .find((m) => m.ok && m.value.t.startsWith('ACTION_'));
    expect(reply?.ok && reply.value.t).toBe('ACTION_ACK');
    expect(reply?.ok && (reply.value.d as { actionId: string }).actionId).toBe(id);
  });
});

describe('resynchronisation (game-state-synchronisation.md)', () => {
  it('a client that missed an update asks for a snapshot and catches up', async () => {
    const t = await startedTable();
    await playOpening(t);
    t.network.drop = (text) => dropNext && text.includes('"STATE_UPDATE"');
    let dropNext = true;
    expect(await act(t, t.host, { type: 'ROLL_DICE' })).toMatchObject({ ok: true });
    dropNext = false;
    const client = t.clients[0] as GameSession;
    const hostVersion = t.host.game.get()?.stateVersion ?? 0;
    expect(client.game.get()?.stateVersion).toBeLessThan(hostVersion);

    // The next update leaves a gap, so the client asks for the snapshot and takes it.
    await act(
      t,
      t.host,
      engineOf(t).turn.phase === 'MAIN'
        ? { type: 'END_TURN' }
        : { type: 'MOVE_ROBBER', hex: 'h0,0' },
    );
    t.tick(300);
    expect(client.game.get()?.stateVersion).toBe(t.host.game.get()?.stateVersion);
    expect(hashView(client.game.get() as GameView)).toBe(
      hashView((await import('../../src/engine')).projectFor(engineOf(t), 's1')),
    );
  });
});

describe('disconnection and rejoin (disconnection-and-reconnection.md)', () => {
  it('pauses when a seat drops, refuses actions, and resumes when it rejoins with its token', async () => {
    const t = await startedTable();
    await playOpening(t);
    const bo = t.clients[0] as ClientSession;
    const record = bo.rejoinRecord;
    expect(record).not.toBeNull();
    await bo.leave();
    t.network.flush();
    expect(t.host.status.get()).toBe('paused');
    expect(t.host.pausedSeats.get()).toEqual(['s1']);
    expect(t.clients[1]?.status.get()).toBe('paused');
    expect(t.clients[1]?.pausedSeats.get()).toEqual(['s1']);
    expect(await act(t, t.host, { type: 'ROLL_DICE' })).toEqual({
      ok: false,
      reason: 'GAME_PAUSED',
    });
    expect(await act(t, t.clients[1] as GameSession, { type: 'ROLL_DICE' })).toEqual({
      ok: false,
      reason: 'GAME_PAUSED',
    });

    const pairing = await t.host.reconnectSeat('s1');
    if (!pairing.ok || record === null) throw new Error('no rejoin offer');
    const joined = await ClientSession.join(t.deps, {
      offerText: pairing.handle.offerText,
      name: 'Bo',
      rejoin: { sessionId: record.sessionId, seatToken: record.seatToken },
    });
    if (!joined.ok) throw new Error('join failed');
    expect(await pairing.handle.submitAnswer(joined.session.answerText)).toEqual({ ok: true });
    t.network.flush();
    expect(joined.session.mySeat.get()).toBe('s1');
    expect(joined.session.status.get()).toBe('playing');
    expect((joined.session.game.get() as GameView).forSeat).toBe('s1');
    expect(t.host.status.get()).toBe('playing');
    expect(t.host.pausedSeats.get()).toEqual([]);
    expect(t.clients[1]?.status.get()).toBe('playing');
    expect(await act(t, t.host, { type: 'ROLL_DICE' })).toMatchObject({ ok: true });
    expect(joined.session.game.get()?.stateVersion).toBe(t.host.game.get()?.stateVersion);
  });

  it('refuses a rejoin with the wrong seat token', async () => {
    const t = await startedTable();
    await playOpening(t);
    const bo = t.clients[0] as ClientSession;
    const record = bo.rejoinRecord;
    await bo.leave();
    t.network.flush();
    const pairing = await t.host.reconnectSeat('s1');
    if (!pairing.ok || record === null) throw new Error('setup');
    const bad = await ClientSession.join(t.deps, {
      offerText: pairing.handle.offerText,
      name: 'Bo',
      rejoin: { sessionId: record.sessionId, seatToken: 'WRONGTOKENWRONGTOKEN12' },
    });
    if (!bad.ok) throw new Error('join');
    await pairing.handle.submitAnswer(bad.session.answerText);
    t.network.flush();
    expect(bad.session.status.get()).toBe('closed');
    expect(bad.session.closeReason.get()).toEqual({ kind: 'rejected', code: 'BAD_TOKEN' });
    expect(t.host.status.get()).toBe('paused');
  });

  it('refuses a rejoin for the wrong game', async () => {
    const t = await startedTable();
    await playOpening(t);
    const bo = t.clients[0] as ClientSession;
    const record = bo.rejoinRecord;
    await bo.leave();
    t.network.flush();
    const pairing = await t.host.reconnectSeat('s1');
    if (!pairing.ok || record === null) throw new Error('setup');
    const bad = await ClientSession.join(t.deps, {
      offerText: pairing.handle.offerText,
      name: 'Bo',
      rejoin: { sessionId: 'SOMEOTHERSESSIONIDXXXX', seatToken: record.seatToken },
    });
    if (!bad.ok) throw new Error('join');
    await pairing.handle.submitAnswer(bad.session.answerText);
    t.network.flush();
    expect(bad.session.closeReason.get()).toEqual({ kind: 'rejected', code: 'SESSION_MISMATCH' });
  });

  it('does not offer a rejoin for a seat that is present', async () => {
    const t = await startedTable();
    expect((await t.host.reconnectSeat('s1')).ok).toBe(false);
  });
});

describe('end of game', () => {
  it('moves every device to ended when someone wins, and refuses further actions', async () => {
    const t = await startedTable();
    await playOpening(t);
    // Stage the finish: s0 holds 8 points and a victory card sits on top of the deck.
    let s = edit(engineOf(t), (d) => {
      d.config.victoryTarget = 9;
      d.turn.phase = 'MAIN';
      d.turn.diceRolled = true;
      const at = d.devDeck.lastIndexOf('victory_point');
      d.devDeck.splice(at, 1);
      d.devDeck.push('victory_point');
    });
    const taken = new Set(Object.keys(s.pieces.buildings));
    for (const v of spread(3, taken)) s = placeBuilding(s, 's0', v, 'city');
    s = giveHand(s, 's0', { ore: 1, wool: 1, grain: 1 });
    setEngine(t, s);
    // Nobody hears anything of the totals before the end: they name cards still in hand.
    for (const side of [t.host, ...t.clients]) expect(side.summary.get()).toBeNull();
    t.tick(5_000);

    expect(await act(t, t.host, { type: 'BUY_DEV_CARD' })).toMatchObject({ ok: true });
    for (const side of [t.host, ...t.clients]) {
      expect(side.status.get()).toBe('ended');
      expect(side.game.get()?.winner).toBe('s0');
      expect(side.game.get()?.revealed).toBeDefined();
      // Everybody gets the same totals.
      expect(side.summary.get()).toEqual(t.host.summary.get());
    }
    const summary = t.host.summary.get();
    expect(summary?.durationMs).toBeGreaterThanOrEqual(5_000);
    expect(summary?.stats.seats.s0?.cards).toEqual([
      { type: 'victory_point', turn: 1, played: false },
    ]);
    expect(summary?.stats.seats.s0?.points.total).toBe(9);
    expect(summary?.record).toMatchObject({ winner: 's0', rules: { victoryTarget: 9 } });
    expect(summary?.record.players.find((p) => p.seat === 's0')?.points).toBe(9);
    expect(await act(t, t.clients[0] as GameSession, { type: 'ROLL_DICE' })).toEqual({
      ok: false,
      reason: 'GAME_OVER',
    });
  });
});
