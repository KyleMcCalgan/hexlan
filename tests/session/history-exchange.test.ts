import { describe, expect, it } from 'vitest';
import { presetConfig, type GameRecord } from '../../src/engine';
import { decode, encode, envelope, type MessageBody } from '../../src/protocol';
import { ClientSession, HostSession, type GameHistory } from '../../src/session';
import { MemoryLinkHub, MemoryNetwork } from '../../src/transport';
import { SessionClock, makeDepsFactory } from '../kit/session-kit';
import { gameId, gameRecord, pid } from '../kit/record-kit';

const [ann, bo, cy] = [pid('a'), pid('b'), pid('c')];

class MemoryHistory implements GameHistory {
  added = 0;
  readonly games = new Map<string, GameRecord>();
  constructor(records: GameRecord[] = []) {
    for (const r of records) this.games.set(r.gameId, r);
  }
  list() {
    return Promise.resolve([...this.games.values()]);
  }
  add(records: GameRecord[]) {
    this.added += records.length;
    for (const r of records) if (!this.games.has(r.gameId)) this.games.set(r.gameId, r);
    return Promise.resolve();
  }
  get ids() {
    return [...this.games.keys()].sort();
  }
}

const ids = (...n: number[]) => n.map(gameId);

/** Two phones, each with its own history and player id. */
async function phones(
  mine: GameHistory | undefined,
  theirs: GameHistory | undefined,
  players: { host?: string; guest?: string } = { host: ann, guest: bo },
) {
  const clock = new SessionClock();
  const network = new MemoryNetwork();
  const hub = new MemoryLinkHub(network);
  const base = makeDepsFactory(clock)(hub);
  const hostDeps = { ...base, ...(mine === undefined ? {} : { history: mine }) };
  const guestDeps = { ...base, ...(theirs === undefined ? {} : { history: theirs }) };
  const made = HostSession.create(hostDeps, {
    hostName: 'Ann',
    config: presetConfig('standard', 2),
    ...(players.host === undefined ? {} : { playerId: players.host }),
  });
  if (!made.ok) throw new Error('no host');
  const host = made.session;
  /** Lets time pass, with the promises of the histories and the messages in between. */
  const tick = async (ms: number) => {
    for (let t = 0; t < ms; t += 50) {
      await new Promise((done) => {
        setImmediate(done);
      });
      clock.advance(50, () => {
        network.flush();
      });
      network.flush();
    }
  };
  const connect = async (rejoin?: { sessionId: string; seatToken: string }) => {
    const pairing = await (rejoin === undefined ? host.addPlayer() : host.reconnectSeat('s1'));
    if (!pairing.ok) throw new Error('no pairing');
    const joined = await ClientSession.join(guestDeps, {
      offerText: pairing.handle.offerText,
      name: 'Bo',
      ...(players.guest === undefined ? {} : { playerId: players.guest }),
      ...(rejoin === undefined ? {} : { rejoin }),
    });
    if (!joined.ok) throw new Error('no join');
    await pairing.handle.submitAnswer(joined.session.answerText);
    network.flush();
    return joined.session;
  };
  const guest = await connect();
  const linkOf = (s: ClientSession) =>
    (s as unknown as { link: { send(t: string): void; close(): void } }).link;
  return {
    host,
    guest,
    tick,
    connect,
    network,
    /** Sends as the guest what a well-behaved app never would. */
    raw: (body: MessageBody) => {
      const text = encode(envelope(body, 999));
      if (!text.ok) throw new Error('not encodable');
      linkOf(guest).send(text.value);
    },
    cut: (s: ClientSession) => {
      linkOf(s).close();
      network.flush();
    },
    /** Counts messages by type that reach the host. */
    watchHost: () => {
      const seen: string[] = [];
      const target = host as unknown as { onText(c: unknown, t: string): void };
      const original = target.onText.bind(host);
      target.onText = (c, t) => {
        const m = decode(t, 'client');
        if (m.ok) seen.push(m.value.t);
        original(c, t);
      };
      return seen;
    },
    start: async () => {
      await guest.setReady(true);
      network.flush();
      await host.setReady(true);
      expect(await host.start()).toEqual({ ok: true });
      network.flush();
    },
  };
}

describe('exchange of finished games', () => {
  it('gives each phone the games it does not have, in both directions', async () => {
    const a = new MemoryHistory([1, 2, 3].map((n) => gameRecord(n, [ann, bo])));
    const b = new MemoryHistory([3, 4].map((n) => gameRecord(n, [ann, bo], 1)));
    const t = await phones(a, b);
    await t.tick(3_000);
    expect(a.ids).toEqual(ids(1, 2, 3, 4));
    expect(b.ids).toEqual(ids(1, 2, 3, 4));
    // Number 3 was on both, with another winner: neither is overwritten.
    expect(a.games.get(gameId(3))?.winner).toBe('s0');
    expect(b.games.get(gameId(3))?.winner).toBe('s1');
  });

  it('never tells about games with other people', async () => {
    const a = new MemoryHistory([gameRecord(1, [ann, cy]), gameRecord(2, [ann, bo, cy])]);
    const b = new MemoryHistory([gameRecord(3, [bo, cy]), gameRecord(4, [bo, null])]);
    const t = await phones(a, b);
    await t.tick(3_000);
    expect(b.ids).toEqual(ids(2, 3, 4));
    expect(a.ids).toEqual(ids(1, 2));
  });

  it('refuses games from a hostile phone in which not both took part', async () => {
    const a = new MemoryHistory([gameRecord(1, [ann, bo])]);
    const t = await phones(a, undefined);
    const wrong = [
      gameRecord(5, [ann, cy]),
      gameRecord(6, [bo, cy]),
      gameRecord(7, [ann, bo, bo]),
      gameRecord(8, [ann, null]),
    ];
    t.raw({ t: 'HISTORY_RECORDS', d: { records: [...wrong, gameRecord(9, [bo, ann])] } });
    t.raw({ t: 'HISTORY_RECORDS', d: { records: [gameRecord(1, [ann, bo], 1)] } });
    await t.tick(500);
    expect(a.ids).toEqual(ids(1, 9));
    expect(a.games.get(gameId(1))?.winner).toBe('s0');
    expect(t.guest.status.get()).toBe('lobby');
  });

  it('stops taking games after a while, and answers one list only', async () => {
    const a = new MemoryHistory([gameRecord(1, [ann, bo])]);
    const t = await phones(a, undefined);
    let answers = 0;
    (t.guest as unknown as { history: { receive(b: MessageBody): void } }).history = {
      receive: (b) => {
        if (b.t === 'HISTORY_RECORDS') answers += 1;
      },
    };
    for (let i = 0; i < 20; i += 1) t.raw({ t: 'HISTORY_HAVE', d: { ids: [], last: true } });
    await t.tick(2_000);
    expect(answers).toBe(1);
    for (let i = 0; i < 500; i += 1) {
      const records = [0, 1, 2, 3, 4].map((k) => gameRecord(100 + i * 5 + k, [ann, bo]));
      t.raw({ t: 'HISTORY_RECORDS', d: { records } });
      if (i % 20 === 19) await t.tick(1_000);
    }
    expect(a.added).toBe(2_000);
  });

  it('copes with long lists, slowly enough for the host, while the lobby goes on', async () => {
    const all = Array.from({ length: 450 }, (_, n) => gameRecord(n, [ann, bo], n % 2));
    const a = new MemoryHistory(all.filter((_, n) => n < 300));
    const b = new MemoryHistory(all.filter((_, n) => n >= 210));
    const t = await phones(a, b);
    const seen = t.watchHost();
    let before = 0;
    for (let s = 0; s < 15; s += 1) {
      await t.tick(1_000);
      expect(seen.length - before).toBeLessThanOrEqual(6);
      before = seen.length;
    }
    await t.guest.setReady(true);
    t.network.flush();
    expect(t.host.lobby.get()?.seats[1]?.ready).toBe(true);
    await t.tick(1_000);
    expect(a.games.size).toBe(450);
    expect(b.games.size).toBe(450);
    expect(seen.filter((x) => x === 'HISTORY_HAVE').length).toBe(2);
  });

  it('goes on in a running game, and starts again after a rejoin', async () => {
    const a = new MemoryHistory([gameRecord(1, [ann, bo])]);
    const b = new MemoryHistory([gameRecord(2, [ann, bo])]);
    const t = await phones(a, b);
    await t.start(); // before the exchange had time for anything
    await t.tick(2_000);
    expect(a.ids).toEqual(ids(1, 2));
    expect(b.ids).toEqual(ids(1, 2));
    expect(t.host.lastRejection.get()).toBeNull();
    expect(t.guest.lastRejection.get()).toBeNull();

    a.games.set(gameId(3), gameRecord(3, [ann, bo]));
    b.games.set(gameId(4), gameRecord(4, [ann, bo]));
    const seat = t.guest.rejoinRecord;
    if (seat === null) throw new Error('no seat');
    t.cut(t.guest);
    const back = await t.connect({ sessionId: seat.sessionId, seatToken: seat.seatToken });
    expect(back.status.get()).toBe('playing');
    await t.tick(2_000);
    expect(a.ids).toEqual(ids(1, 2, 3, 4));
    expect(b.ids).toEqual(ids(1, 2, 3, 4));
    expect(back.lobby.get()?.seats[0]?.playerId).toBe(ann);
  });

  it.each([
    ['the host', { guest: bo }],
    ['the guest', { host: ann }],
  ])('does nothing when %s has no id', async (_, players) => {
    const a = new MemoryHistory([gameRecord(1, [ann, bo])]);
    const b = new MemoryHistory([gameRecord(2, [ann, bo])]);
    const t = await phones(a, b, players);
    t.raw({ t: 'HISTORY_RECORDS', d: { records: [gameRecord(3, [ann, bo])] } });
    await t.tick(1_000);
    expect([a.ids, b.ids]).toEqual([ids(1), ids(2)]);
    expect(t.guest.status.get()).toBe('lobby');
  });

  it('leaves the session alone when the storage fails, or the phone goes away half-way', async () => {
    const broken: GameHistory = {
      list: () => Promise.reject(new Error('no disk')),
      add: () => Promise.reject(new Error('no disk')),
    };
    const b = new MemoryHistory(Array.from({ length: 60 }, (_, n) => gameRecord(n, [ann, bo])));
    const t = await phones(broken, b);
    await t.tick(1_000);
    expect(t.host.status.get()).toBe('lobby');
    expect(t.guest.status.get()).toBe('lobby');
    t.cut(t.guest);
    await t.tick(1_000);
    expect(t.host.status.get()).toBe('lobby');
    expect(t.host.lobby.get()?.seats[1]?.state).toBe('empty');
  });
});
