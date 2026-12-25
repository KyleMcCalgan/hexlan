import { describe, expect, it } from 'vitest';
import {
  liveStats,
  liveStatsSchema,
  presetConfig,
  type GameState,
  type SeatId,
  type StatsLog,
} from '../../src/engine';
import { Rng, seedToState } from '../../src/engine/rng';
import { boost, randomMove } from '../../src/engine/testing/bot';
import { edit, giveHand, placeBuilding, spread } from '../../src/engine/testing/kit';
import { memoryStorage } from '../../src/persistence';
import { decode, type MessageBody } from '../../src/protocol';
import {
  ClientSession,
  HostSession,
  createLocalTable,
  type GameSession,
  type LiveStats,
  type SessionDeps,
} from '../../src/session';
import { loadSavedGame, listSavedGames } from '../../src/session/saved-game';
import { SessionClock, makeDepsFactory } from '../kit/session-kit';
import { parsers } from '../kit/storage-kit';

/** The public totals during the game (D-110), through the real sessions over the in-memory network. */
const NAMES = ['Bo', 'Cy'];
const inner = (host: HostSession) => host as unknown as { engine: GameState; statsLog: StatsLog };

const rolled = (s: LiveStats) => s.rolls.reduce((a, b) => a + b, 0);

async function table() {
  const storage = memoryStorage(parsers);
  const clock = new SessionClock();
  let deps: SessionDeps | undefined;
  const t = await createLocalTable({
    players: NAMES,
    config: { ...presetConfig('standard', 3), seatOrderMode: 'lobby', turnTimer: false },
    saves: () => storage.saves,
    makeDeps: (hub) => (deps = makeDepsFactory(clock)(hub)),
  });
  if (deps === undefined) throw new Error('no deps');
  const tick = (ms: number) => {
    for (let at = 0; at < ms; at += 100)
      clock.advance(100, () => {
        t.network.flush();
      });
    t.network.flush();
  };
  for (const c of t.clients) await c.setReady(true);
  t.network.flush();
  await t.host.setReady(true);
  for (const side of [t.host, ...t.clients]) expect(side.stats.get()).toBeNull();
  expect(await t.host.start()).toEqual({ ok: true });
  t.network.flush();
  return { ...t, deps, storage, tick };
}
type Started = Awaited<ReturnType<typeof table>>;

/** Random moves of every seat, each through its own session, until the dice have been rolled `rolls` times more. */
async function play(
  t: Started,
  rolls: number,
  seed = 'live',
  host = t.host,
  clients: readonly ClientSession[] = t.clients,
): Promise<void> {
  const rng = new Rng(seedToState(seed));
  const goal = rolled(host.stats.get() as LiveStats) + rolls;
  for (let i = 0; i < 5_000; i += 1) {
    if (rolled(host.stats.get() as LiveStats) >= goal) return;
    const state = inner(host).engine;
    if (state.turn.phase === 'PRE_ROLL') inner(host).engine = boost(state, rng);
    const move = randomMove(inner(host).engine, rng);
    const who: GameSession | undefined =
      move.seat === 's0' ? host : clients.find((c) => c.mySeat.get() === move.seat);
    const answer = who?.act(move.action);
    t.tick(100);
    await answer;
  }
  throw new Error('the dice were not rolled often enough');
}

/** The host's totals are the projection of its log, and every other phone has the same. */
function agree(host: HostSession, clients: readonly ClientSession[]): LiveStats {
  const stats = host.stats.get();
  if (stats === null) throw new Error('no statistics');
  expect(stats).toEqual(liveStats(inner(host).statsLog, inner(host).engine.turn.turnNumber));
  for (const c of clients) expect(c.stats.get()).toEqual(stats);
  return stats;
}

/** What this phone receives from now on. */
function listen(client: ClientSession): MessageBody[] {
  const got: MessageBody[] = [];
  const { link } = client as unknown as { link: { onMessage(cb: (t: string) => void): void } };
  link.onMessage((text) => {
    const m = decode(text, 'host');
    if (m.ok) got.push(m.value);
  });
  return got;
}

async function comeBack(t: Started, host: HostSession, seat: SeatId, old: ClientSession) {
  const record = old.rejoinRecord;
  const pairing = await host.reconnectSeat(seat);
  if (!pairing.ok || record === null) throw new Error('no code');
  const joined = await ClientSession.join(t.deps, {
    offerText: pairing.handle.offerText,
    name: 'Whoever',
    rejoin: { sessionId: record.sessionId, seatToken: record.seatToken },
  });
  if (!joined.ok) throw new Error('no answer');
  await pairing.handle.submitAnswer(joined.session.answerText);
  t.network.flush();
  return joined.session;
}

describe('statistics during the game', () => {
  it('are there from the start, and the same on every phone while it is played', async () => {
    const t = await table();
    const first = agree(t.host, t.clients);
    expect(first.turns).toBe(0);
    expect(rolled(first)).toBe(0);
    expect(Object.keys(first.seats)).toEqual(['s0', 's1', 's2']);
    for (let i = 0; i < 6; i += 1) {
      await play(t, 3, `live-${String(i)}`);
      agree(t.host, t.clients);
    }
    const later = agree(t.host, t.clients);
    expect(rolled(later)).toBe(18);
    expect(liveStatsSchema.safeParse(later).success).toBe(true);
  });

  it('are sent only when a total has changed, and after the state they belong to', async () => {
    const t = await table();
    const client = t.clients[0] as ClientSession;
    const got = listen(client);
    await play(t, 8);
    const sent = got.flatMap((m) => (m.t === 'GAME_STATS' ? [JSON.stringify(m.d)] : []));
    expect(sent.length).toBeGreaterThan(5);
    sent.forEach((text, i) => {
      if (i > 0) expect(text).not.toBe(sent[i - 1]);
    });
    expect(got.filter((m) => m.t === 'STATE_UPDATE').length).toBeGreaterThan(sent.length);
    let turn = 0;
    for (const m of got) {
      if (m.t === 'STATE_UPDATE') turn = m.d.dyn.turn.turnNumber;
      if (m.t === 'GAME_STATS') expect(m.d.turns).toBe(turn);
    }
  });

  it('are right again after a reconnect', async () => {
    const t = await table();
    await play(t, 8);
    const [bo, cy] = t.clients as [ClientSession, ClientSession];
    const before = agree(t.host, t.clients);
    await bo.leave();
    t.network.flush();
    expect(t.host.status.get()).toBe('paused');
    const back = await comeBack(t, t.host, 's1', bo);
    expect(back.stats.get()).toEqual(before);
    await play(t, 4, 'after', t.host, [back, cy]);
    expect(rolled(agree(t.host, [back, cy]))).toBeGreaterThan(rolled(before));
  });

  it('are right again after a resync', async () => {
    const t = await table();
    await play(t, 4);
    let losing = true;
    t.network.drop = (text) =>
      losing && (text.includes('"STATE_UPDATE"') || text.includes('"GAME_STATS"'));
    const missed = rolled(agree(t.host, t.clients));
    await play(t, 2, 'missed');
    losing = false;
    expect(rolled(t.host.stats.get() as LiveStats)).toBe(missed + 2);
    expect(rolled(t.clients[0]?.stats.get() as LiveStats)).toBe(missed);
    const got = listen(t.clients[0] as ClientSession);
    (t.clients[0] as unknown as { requestResync(): void }).requestResync();
    t.tick(300);
    const at = (type: MessageBody['t']) => got.findIndex((m) => m.t === type);
    expect(at('STATE')).toBeGreaterThanOrEqual(0);
    expect(at('GAME_STATS')).toBeGreaterThan(at('STATE'));
    agree(t.host, t.clients.slice(0, 1));
  });

  it('go on after the game was saved and opened again', async () => {
    const t = await table();
    await play(t, 8);
    const before = agree(t.host, t.clients);
    await t.host.leave();
    t.tick(1_000);
    const [game] = await listSavedGames(t.storage.saves);
    const loaded = await loadSavedGame(t.storage.saves, game?.gameId ?? '');
    if (!loaded.ok) throw new Error(loaded.reason);
    const host = HostSession.resume(t.deps, loaded, () => t.storage.saves);
    expect(host.stats.get()).toEqual(before);
    const back: ClientSession[] = [];
    for (const [i, c] of t.clients.entries())
      back.push(await comeBack(t, host, `s${String(i + 1)}` as SeatId, c));
    expect(host.status.get()).toBe('playing');
    for (const c of back) expect(c.stats.get()).toEqual(before);
    await play(t, 4, 'after', host, back);
    expect(rolled(agree(host, back))).toBeGreaterThan(rolled(before));
  });

  it('stay after the end, also when the host has gone', async () => {
    const t = await table();
    await play(t, 8);
    let s = edit(inner(t.host).engine, (d) => {
      d.config.victoryTarget = 9;
      d.turn.phase = 'MAIN';
      d.turn.diceRolled = true;
      d.turn.activeSeat = 's0';
      d.turn.freeRoadsLeft = 0;
      d.turn.discardsOwed = {};
      d.turn.stealTargets = [];
      d.pendingTrade = null;
      d.devDeck.push('victory_point');
    });
    for (const v of spread(4, new Set(Object.keys(s.pieces.buildings))))
      s = placeBuilding(s, 's0', v, 'city');
    inner(t.host).engine = giveHand(s, 's0', { ore: 1, wool: 1, grain: 1 });
    expect(await t.host.act({ type: 'BUY_DEV_CARD' })).toMatchObject({ ok: true });
    t.network.flush();
    const last = agree(t.host, t.clients);
    const { stats } = t.host.summary.get() ?? {};
    expect(last.turns).toBe(stats?.turns);
    expect(last.seats.s1?.expected).toBe(stats?.seats.s1?.expected);
    await t.host.leave();
    t.tick(1_000);
    for (const side of [t.host, ...t.clients]) {
      expect(side.status.get()).toBe('closed');
      expect(side.stats.get()).toEqual(last);
    }
  });
});
