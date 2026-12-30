import { describe, expect, it } from 'vitest';
import { presetConfig } from '../../src/engine';
import { ClientSession, HostSession, loadSavedGame, type SessionDeps } from '../../src/session';
import { MemoryLinkHub, MemoryNetwork, readRoomCode } from '../../src/transport';
import { FakeRelay } from '../kit/fake-relay';
import { SessionClock, makeDepsFactory } from '../kit/session-kit';
import { parsers } from '../kit/storage-kit';
import { memoryStorage } from '../../src/persistence';

const OWN = { code: 'ABC234', key: 'k'.repeat(22) };

function world(players: 2 | 3 = 2) {
  const clock = new SessionClock();
  const relay = new FakeRelay();
  const deps: SessionDeps = {
    ...makeDepsFactory(clock)(new MemoryLinkHub(new MemoryNetwork())),
    online: relay.deps(clock),
  };
  const tick = (ms: number) => {
    for (let t = 0; t < ms; t += 100) {
      clock.advance(100, () => {
        relay.flush();
      });
      relay.flush();
    }
  };
  const storage = memoryStorage(parsers);
  const made = HostSession.create(deps, {
    hostName: 'Ana',
    // Without the timer, which would place for whoever takes too long.
    config: { ...presetConfig('standard', 3), turnTimer: false },
    saves: () => storage.saves,
  });
  if (!made.ok) throw new Error('no host');
  const host = made.session;
  void host.setPlayerCount(players);
  const join = (name: string, rejoin?: { sessionId: string; seatToken: string }) => {
    const r = ClientSession.joinRoom(deps, {
      code: OWN.code,
      name,
      ...(rejoin === undefined ? {} : { rejoin }),
    });
    if (!r.ok) throw new Error('no session');
    relay.flush();
    return r.session;
  };
  return { clock, relay, deps, tick, host, join, storage };
}

async function playing(players: 2 | 3 = 2) {
  const w = world(players);
  w.host.openRoom(OWN);
  w.relay.flush();
  const guests = ['Ben', 'Cleo'].slice(0, players - 1).map((n) => w.join(n));
  await w.host.setReady(true);
  for (const g of guests) await g.setReady(true);
  w.relay.flush();
  expect(await w.host.start()).toEqual({ ok: true });
  w.relay.flush();
  const [guest] = guests;
  if (guest === undefined) throw new Error('no guest');
  return { ...w, guest, guests };
}

/** Whoever is next places a piece. */
async function placeOne(w: { host: HostSession; guests: ClientSession[]; relay: FakeRelay }) {
  for (const s of [w.host, ...w.guests]) {
    const hints = s.hints.get();
    const vertex = hints?.settlementVertices[0];
    const edge = hints?.roadEdges[0];
    if (vertex === undefined && edge === undefined) continue;
    const done = s.act(
      vertex !== undefined
        ? { type: 'SETUP_PLACE_SETTLEMENT', vertex }
        : { type: 'SETUP_PLACE_ROAD', edge: edge ?? '' },
    );
    w.relay.flush();
    return done;
  }
  throw new Error('nobody can place');
}

describe('room codes', () => {
  it('takes a code as people type it, and nothing else', () => {
    expect(readRoomCode(' abc-234 ')).toBe('ABC234');
    for (const bad of ['', 'ABC23', 'ABC2345', 'ABC10O']) expect(readRoomCode(bad)).toBeNull();
  });
});

describe('joining online', () => {
  it('everybody with the code gets a seat of their own, until there is none left', () => {
    const w = world(3);
    w.host.openRoom(OWN);
    w.relay.flush();
    expect(w.host.room.get()).toEqual({ code: 'ABC234', state: 'open', problem: null });
    const [ben, cleo] = [w.join('Ben'), w.join('Cleo')];
    expect([ben.mySeat.get(), cleo.mySeat.get()]).toEqual(['s1', 's2']);
    expect(ben.lobby.get()?.seats.map((s) => s.name)).toEqual(['Ana', 'Ben', 'Cleo']);
    const dan = w.join('Dan');
    expect(dan.closeReason.get()).toEqual({ kind: 'rejected', code: 'SESSION_FULL' });
    expect(w.host.lobby.get()?.pairing.open).toBe(false);
  });

  it('says why it did not work', async () => {
    const w = world();
    expect(w.join('Ben').closeReason.get()).toEqual({ kind: 'online', problem: 'no_room' });
    w.host.openRoom(OWN);
    w.relay.flush();
    await w.host.leave();
    w.tick(1000);
    expect(w.join('Ben').closeReason.get()).toEqual({ kind: 'online', problem: 'host_away' });
    w.relay.spent = true;
    expect(w.join('Ben').closeReason.get()).toEqual({ kind: 'online', problem: 'spent' });
    w.relay.up = false;
    const ben = w.join('Ben');
    w.tick(5_000);
    expect(ben.status.get()).toBe('joining');
    w.tick(5_000);
    expect(ben.closeReason.get()).toEqual({ kind: 'online', problem: 'unreachable' });
    // For the screen that says it failed: every attempt, with what the browser said.
    expect(ben.connectionReport()).toHaveLength(4);
    expect(ben.connectionReport()[0]).toContain('1006');
  });

  it('a phone that finds its network a moment later gets in by itself', () => {
    const w = world();
    w.host.openRoom(OWN);
    w.relay.flush();
    w.relay.up = false;
    const ben = w.join('Ben');
    w.tick(500);
    w.relay.up = true;
    ben.wake();
    w.relay.flush();
    expect(ben.status.get()).toBe('lobby');
  });

  it('leaving while it still tries ends it', async () => {
    const w = world();
    w.host.openRoom(OWN);
    w.relay.flush();
    w.relay.up = false;
    const ben = w.join('Ben');
    await ben.leave();
    w.relay.up = true;
    const before = w.relay.sockets.length;
    w.tick(30_000);
    expect(w.relay.sockets).toHaveLength(before);
    expect(ben.closeReason.get()).toEqual({ kind: 'left' });
  });

  it('the host learns that there is no room today, and can try again', () => {
    const w = world();
    w.relay.spent = true;
    w.host.openRoom(OWN);
    w.relay.flush();
    expect(w.host.room.get()).toMatchObject({ state: 'closed', problem: 'spent' });
    w.relay.spent = false;
    w.host.openRoom(OWN);
    w.relay.flush();
    expect(w.host.room.get()?.state).toBe('open');
  });

  it('nobody else can host under the same code', () => {
    const w = world();
    w.host.openRoom(OWN);
    w.relay.flush();
    w.host.openRoom({ ...OWN, key: 'x'.repeat(22) });
    w.relay.flush();
    expect(w.host.room.get()).toMatchObject({ state: 'closed', problem: 'taken' });
  });

  it('a removed player is out and does not come back by itself', async () => {
    const w = world();
    w.host.openRoom(OWN);
    w.relay.flush();
    const ben = w.join('Ben');
    await w.host.kick('s1');
    w.tick(30_000);
    expect(ben.closeReason.get()).toEqual({ kind: 'kicked' });
    expect(w.host.lobby.get()?.seats[1]?.state).toBe('empty');
  });

  it('a lost connection in the lobby heals, and the seat is theirs again', () => {
    const w = world();
    w.host.openRoom(OWN);
    w.relay.flush();
    const ben = w.join('Ben');
    w.relay.breakAll();
    w.tick(200);
    expect(ben.connection.get()).toBe('lost');
    w.tick(20_000);
    expect(ben.status.get()).toBe('lobby');
    expect(ben.connection.get()).toBe('ok');
    expect(w.host.lobby.get()?.seats[1]).toMatchObject({ name: 'Ben', state: 'connected' });
  });
});

describe('a game online', () => {
  it('goes on after every single break of the connections, with nothing lost', async () => {
    const w = await playing(3);
    for (let n = 1; n <= 12; n += 1) {
      expect(await placeOne(w)).toMatchObject({ ok: true });
      w.relay.breakAll();
      w.tick(200);
      expect(w.host.status.get()).toBe('paused');
      expect(w.guest.status.get()).toBe('paused');
      expect(w.guest.pausedSeats.get()).toContain(w.guest.mySeat.get());
      w.tick(40_000);
      for (const s of [w.host, ...w.guests]) {
        expect(s.status.get()).toBe('playing');
        expect(s.pausedSeats.get()).toEqual([]);
        expect(s.game.get()?.stateVersion).toBe(w.host.game.get()?.stateVersion);
      }
    }
  });

  it('only the player who is gone comes back; the other one waits', async () => {
    const w = await playing(3);
    const [ben, cleo] = w.guests;
    w.relay.sockets[1]?.cut(1006);
    w.relay.flush();
    expect(ben?.pausedSeats.get()).toEqual(['s1']);
    expect(cleo?.status.get()).toBe('paused');
    expect(cleo?.connection.get()).toBe('ok');
    ben?.wake();
    w.relay.flush();
    expect(w.guests.map((g) => g.status.get())).toEqual(['playing', 'playing']);
  });

  it('a player is back before the host noticed that they were gone', async () => {
    const w = await playing();
    const seat = w.guest.rejoinRecord;
    if (seat === null) throw new Error('no seat');
    // The old connection is still open as far as anybody knows.
    const again = w.join('Ben', { sessionId: seat.sessionId, seatToken: seat.seatToken });
    expect(again.mySeat.get()).toBe(seat.seat);
    expect(again.status.get()).toBe('playing');
    expect(w.host.status.get()).toBe('playing');
  });

  it.each(['guest', 'host'] as const)(
    'a %s whose phone was locked notices the dead connection on waking, not 15 s later',
    async (who) => {
      const w = await playing();
      const socket = w.relay.sockets[who === 'host' ? 0 : 1];
      if (socket === undefined) throw new Error('no socket');
      socket.dead = true;
      w[who].wake();
      w.tick(4_100);
      expect(w.relay.sockets.length).toBeGreaterThanOrEqual(2);
      w.tick(6_000);
      expect(w.relay.sockets.length).toBeGreaterThanOrEqual(3);
      expect([w.host.status.get(), w.guest.status.get()]).toEqual(['playing', 'playing']);
      expect(w.guest.connection.get()).toBe('ok');
    },
  );

  it('waking with a good connection changes nothing', async () => {
    const w = await playing();
    w.host.wake();
    w.guest.wake();
    w.tick(20_000);
    expect(w.relay.sockets).toHaveLength(2);
    expect(w.guest.status.get()).toBe('playing');
  });

  it('a player whose app was closed waits for a host who is just coming back', async () => {
    const w = await playing();
    const seat = w.guest.rejoinRecord;
    if (seat === null) throw new Error('no seat');
    w.relay.sockets[0]?.cut(1006);
    w.relay.flush();
    await w.guest.leave(); // nobody hears it
    const back = w.join('Ben', { sessionId: seat.sessionId, seatToken: seat.seatToken });
    expect(back.status.get()).toBe('joining');
    w.tick(8_000);
    expect(back.status.get()).toBe('playing');
  });

  it('without the secret of a seat nobody gets into a running game', async () => {
    const w = await playing();
    const session = w.guest.rejoinRecord?.sessionId ?? '';
    w.relay.sockets[1]?.cut(1006);
    w.relay.flush();
    expect(w.join('Eve').closeReason.get()).toEqual({ kind: 'rejected', code: 'GAME_IN_PROGRESS' });
    const wrong = w.join('Eve', { sessionId: session, seatToken: 'x'.repeat(22) });
    expect(wrong.closeReason.get()).toEqual({ kind: 'rejected', code: 'GAME_IN_PROGRESS' });
    expect(wrong.game.get()).toBeNull();
  });

  it('stops trying when the free time is used up, and the host is told', async () => {
    const w = await playing();
    w.relay.spent = true;
    w.relay.breakAll();
    w.tick(5_000);
    expect(w.guest.closeReason.get()).toEqual({ kind: 'online', problem: 'spent' });
    expect(w.host.room.get()).toMatchObject({ state: 'closed', problem: 'spent' });
    expect(w.host.status.get()).toBe('paused');
  });

  it('gives up after half an hour without the host', async () => {
    const w = await playing();
    w.relay.up = false;
    w.relay.breakAll();
    w.tick(31 * 60_000);
    expect(w.guest.closeReason.get()).toEqual({ kind: 'host_lost' });
  });

  it('is saved, resumed in the same room and rejoined with the same seat', async () => {
    const w = await playing();
    await placeOne(w);
    const seat = w.guest.rejoinRecord;
    if (seat === null) throw new Error('no seat');
    await w.host.leave();
    w.tick(1000);
    expect(w.guest.closeReason.get()).toEqual({ kind: 'host_closed' });

    const [save] = await w.storage.saves.all();
    const saved = await loadSavedGame(w.storage.saves, save?.gameId ?? '');
    if (!saved.ok) throw new Error('not saved');
    const host = HostSession.resume(w.deps, saved, () => w.storage.saves);
    host.openRoom(OWN);
    w.relay.flush();
    const back = w.join('Ben', { sessionId: seat.sessionId, seatToken: seat.seatToken });
    expect(back.status.get()).toBe('playing');
    expect(host.status.get()).toBe('playing');
    expect(back.game.get()?.stateVersion).toBe(host.game.get()?.stateVersion);
  });

  it('somebody with an old seat joins the new game the host has opened meanwhile', () => {
    const w = world();
    w.host.openRoom(OWN);
    w.relay.flush();
    const ben = w.join('Ben', { sessionId: 'o'.repeat(22), seatToken: 't'.repeat(22) });
    expect(ben.status.get()).toBe('lobby');
  });
});
