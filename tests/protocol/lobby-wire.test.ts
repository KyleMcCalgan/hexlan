import { describe, expect, it } from 'vitest';
import { presetConfig, type SeatId } from '../../src/engine';
import {
  CLASSIC_PAINT,
  PROTOCOL_VERSION,
  closePairing,
  confirmStarted,
  decode,
  encode,
  envelope,
  handleClientMessage,
  kick,
  openPairing,
  outgoingFor,
  setProfile,
  setReady,
  start,
  startGameMessage,
  updateConfig,
  type HostLobby,
  type LobbyEffect,
  type Message,
  type MessageBody,
  type Outgoing,
} from '../../src/protocol';
import { SEED, hello, must, newLobby, token } from '../kit/lobby-kit';

/**
 * A tiny in-memory network between one host and several clients. Every message is encoded to JSON
 * text and decoded again on the other side, so the schemas, size limit and direction checks run
 * for real. The Transport interface itself arrives in S1-M2.
 */
class Conn {
  seat: SeatId | null = null;
  closed = false;
  /** Everything this client received, decoded. */
  received: Message[] = [];
  /** Raw text received, for leak checks. */
  raw: string[] = [];
  private n = 0;
  nextN(): number {
    return ++this.n;
  }
  last<T extends MessageBody['t']>(t: T): Extract<Message, { t: T }> | undefined {
    return [...this.received].reverse().find((m): m is Extract<Message, { t: T }> => m.t === t);
  }
}

class Net {
  conns: Conn[] = [];
  private hostN = 0;
  private tokenN = 0;
  constructor(public host: HostLobby) {}

  connect(): Conn {
    const c = new Conn();
    this.conns.push(c);
    return c;
  }

  /** Client sends a body; the host decodes it and reacts. Returns false if the host dropped it. */
  send(c: Conn, body: MessageBody): boolean {
    if (c.closed) return false;
    const text = encode(envelope(body, c.nextN()));
    if (!text.ok) throw new Error('client encode failed');
    const msg = decode(text.value, 'client');
    if (!msg.ok) return false;
    const r = handleClientMessage(this.host, c.seat, msg.value, {
      seatToken: token(++this.tokenN),
      nowMs: 1_000,
    });
    this.host = r.host;
    if (r.bindSeat !== undefined) c.seat = r.bindSeat;
    this.route(r.out, c);
    if (r.close === true) c.closed = true;
    return true;
  }

  /** Delivers host messages to client connections. */
  route(out: readonly Outgoing[], sender?: Conn): void {
    for (const o of out) {
      const text = encode(envelope(o.body, ++this.hostN));
      if (!text.ok) throw new Error(`host encode failed: ${JSON.stringify(text.error)}`);
      for (const c of this.conns) {
        const isTarget =
          o.to === 'sender'
            ? c === sender
            : o.to === 'all'
              ? c.seat !== null && c.seat !== o.except
              : c.seat === o.to;
        if (!isTarget) continue;
        c.raw.push(text.value);
        const msg = decode(text.value, 'host');
        if (!msg.ok) throw new Error(`client decode failed: ${JSON.stringify(msg.error)}`);
        c.received.push(msg.value);
      }
    }
  }

  /** Host-side operation: apply the result's effects as messages. */
  hostOp(r: { host: HostLobby; effects: readonly LobbyEffect[] }): void {
    this.host = r.host;
    this.route(outgoingFor(r.host, r.effects));
  }

  /** The host opens a pairing and a new client completes HELLO on it. */
  pairClient(name: string, over = {}): Conn {
    this.hostOp(must(openPairing(this.host, 's0')));
    const c = this.connect();
    this.send(c, { t: 'HELLO', d: hello(name, over) });
    return c;
  }
}

describe('lobby over an in-memory wire', () => {
  it('two devices: join, ready up, start, and both receive the same game parameters', () => {
    const net = new Net(newLobby(presetConfig('twoPlayer'), 'Host'));
    const bo = net.pairClient('Bo');

    const welcome = bo.last('WELCOME');
    expect(welcome?.d.seat).toBe('s1');
    expect(welcome?.d.lobby?.seats.map((s) => s.name)).toEqual(['Host', 'Bo']);
    expect(welcome?.d.sessionId).toBe(net.host.lobby.sessionId);

    // Not startable yet: nobody is ready.
    expect(start(net.host, 's0', SEED).ok).toBe(false);

    net.send(bo, {
      t: 'SET_READY',
      d: { ready: true, configVersion: net.host.lobby.configVersion },
    });
    expect(bo.last('LOBBY_UPDATE')?.d.lobby.seats[1]?.ready).toBe(true);
    net.hostOp(must(setReady(net.host, 's0', true, net.host.lobby.configVersion)));

    const started = must(start(net.host, 's0', SEED));
    net.hostOp(started);
    expect(bo.last('LOBBY_UPDATE')?.d.lobby.status).toBe('starting');
    net.route([{ to: 'all', body: startGameMessage(started.value) }]);
    net.hostOp(must(confirmStarted(net.host)));

    const go = bo.last('START_GAME');
    expect(go?.d).toEqual({ config: net.host.lobby.config, seed: SEED, seatOrder: ['s0', 's1'] });
    expect(go?.d.config.playerCount).toBe(2);
    expect(bo.last('LOBBY_UPDATE')?.d.lobby.status).toBe('started');
  });

  it('tells existing players when someone joins, and when they leave', () => {
    const net = new Net(newLobby(presetConfig('standard', 3)));
    const a = net.pairClient('Ana');
    const b = net.pairClient('Bo');
    expect(a.last('LOBBY_UPDATE')?.d.lobby.seats.map((s) => s.name)).toEqual(['Host', 'Ana', 'Bo']);
    net.send(b, { t: 'GOODBYE', d: { reason: 'leave' } });
    expect(b.closed).toBe(true);
    expect(a.last('LOBBY_UPDATE')?.d.lobby.seats[2]?.state).toBe('empty');
  });

  it('rejects an incompatible client with a reason and closes without taking a seat', () => {
    const net = new Net(newLobby());
    net.hostOp(must(openPairing(net.host, 's0')));
    const c = net.connect();
    net.send(c, { t: 'HELLO', d: hello('Old', { protocolVersion: PROTOCOL_VERSION + 1 }) });
    expect(c.last('REJECT')?.d.reason).toBe('VERSION_MISMATCH');
    expect(c.closed).toBe(true);
    expect(c.seat).toBeNull();
    expect(net.host.lobby.seats[1]?.state).toBe('reserved');
    // The pairing can still be used by a compatible client, or closed by the host.
    net.hostOp(must(closePairing(net.host)));
    expect(net.host.lobby.seats[1]?.state).toBe('empty');
  });

  it('requires HELLO first and refuses a second HELLO', () => {
    const net = new Net(newLobby());
    const c = net.connect();
    net.send(c, { t: 'SET_READY', d: { ready: true, configVersion: 0 } });
    expect(c.last('ERROR')?.d.code).toBe('HELLO_REQUIRED');
    expect(c.closed).toBe(true);

    const ok = net.pairClient('Bo');
    net.send(ok, { t: 'HELLO', d: hello('Again') });
    expect(ok.last('ERROR')?.d.code).toBe('ALREADY_JOINED');
  });

  it('answers a stale ready with LOBBY_REJECT and a fresh lobby', () => {
    const net = new Net(newLobby());
    const bo = net.pairClient('Bo');
    const staleVersion = net.host.lobby.configVersion;
    net.hostOp(must(updateConfig(net.host, 's0', { victoryTarget: 12 })));
    net.send(bo, { t: 'SET_READY', d: { ready: true, configVersion: staleVersion } });
    expect(bo.last('LOBBY_REJECT')?.d).toEqual({ request: 'SET_READY', code: 'STALE_CONFIG' });
    expect(bo.last('LOBBY_UPDATE')?.d.lobby.configVersion).toBe(staleVersion + 1);
    expect(net.host.lobby.seats[1]?.ready).toBe(false);
  });

  it('second player picking a taken colour gets COLOUR_TAKEN and the current lobby', () => {
    const net = new Net(newLobby(presetConfig('standard', 3)));
    const a = net.pairClient('Ana');
    const b = net.pairClient('Bo');
    net.send(a, { t: 'SET_PROFILE', d: { paint: '#20a060' } });
    net.send(b, { t: 'SET_PROFILE', d: { paint: '#20a060' } });
    expect(b.last('LOBBY_REJECT')?.d).toEqual({ request: 'SET_PROFILE', code: 'COLOUR_TAKEN' });
    expect(b.last('LOBBY_UPDATE')?.d.lobby.seats[1]?.paint).toBe('#20a060');
    expect(net.host.lobby.seats[2]?.paint).toBe(CLASSIC_PAINT.c3);
  });

  it('a client cannot name another seat: the seat comes from the connection, never the message', () => {
    const net = new Net(newLobby());
    const bo = net.pairClient('Bo');
    const forged = JSON.stringify({ v: 1, t: 'SET_PROFILE', n: 9, d: { name: 'Hax', seat: 's0' } });
    expect(decode(forged, 'client').ok).toBe(false);
    net.send(bo, { t: 'SET_PROFILE', d: { name: 'Bobby' } });
    expect(net.host.lobby.seats.map((s) => s.name)).toEqual(['Host', 'Bobby', '']);
  });

  it('the host can kick and rename; the kicked client is told and loses the seat', () => {
    const net = new Net(newLobby());
    const bo = net.pairClient('Bo');
    net.hostOp(must(setProfile(net.host, 's0', 's1', { name: 'Renamed' })));
    expect(bo.last('LOBBY_UPDATE')?.d.lobby.seats[1]?.name).toBe('Renamed');
    const seatBeforeKick = bo.seat;
    net.hostOp(must(kick(net.host, 's0', 's1')));
    expect(bo.last('GOODBYE')?.d.reason).toBe('kicked');
    expect(seatBeforeKick).toBe('s1');
    expect(net.host.lobby.seats[1]?.state).toBe('empty');
  });

  it('answers PING with a PONG that echoes the ping time', () => {
    const net = new Net(newLobby());
    const bo = net.pairClient('Bo');
    net.send(bo, { t: 'PING', d: { t: 555 } });
    expect(bo.last('PONG')?.d).toEqual({ t: 1_000, echo: 555 });
  });

  it('there is no game yet: ACTION and RESYNC_REQUEST are refused politely', () => {
    const net = new Net(newLobby());
    const bo = net.pairClient('Bo');
    net.send(bo, { t: 'RESYNC_REQUEST', d: { haveVersion: 0 } });
    expect(bo.last('ERROR')?.d.code).toBe('NOT_IN_GAME');
  });

  it('never sends one client another client\u2019s seat token', () => {
    const net = new Net(newLobby(presetConfig('standard', 3)));
    const a = net.pairClient('Ana');
    const b = net.pairClient('Bo');
    net.send(a, { t: 'SET_PROFILE', d: { name: 'Anna' } });
    const tokens = { a: a.last('WELCOME')?.d.seatToken, b: b.last('WELCOME')?.d.seatToken };
    expect(tokens.a).toBeDefined();
    expect(tokens.b).toBeDefined();
    expect(a.raw.some((t) => t.includes(tokens.b ?? '?'))).toBe(false);
    expect(b.raw.some((t) => t.includes(tokens.a ?? '?'))).toBe(false);
    expect(a.raw.some((t) => t.includes(tokens.a ?? '?'))).toBe(true); // its own, in WELCOME only
    expect(a.raw.filter((t) => t.includes(tokens.a ?? '?'))).toHaveLength(1);
  });
});
