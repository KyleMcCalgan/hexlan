import type { OnlineDeps } from '../../src/session';
import { RelayGuest, RelayRoom, type RelayDeps, type RelaySocket } from '../../src/transport';
import type { SessionClock } from './session-kit';

class FakeSocket implements RelaySocket {
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onclose: ((event: { code: number }) => void) | null = null;
  open = true;
  /** Looks open and carries nothing, as after a phone was locked. */
  dead = false;
  /** What the relay does with a message, and when this end hangs up. */
  heard: (text: string) => void = () => undefined;
  hungUp: () => void = () => undefined;

  constructor(private readonly relay: FakeRelay) {}

  send(text: string): void {
    if (this.open && !this.dead && this.relay.up)
      this.relay.later(() => {
        if (this.open) this.heard(text);
      });
  }

  close(): void {
    if (!this.open) return;
    this.open = false;
    this.relay.later(() => {
      this.hungUp();
    });
  }

  /** From the relay. */
  deliver(text: string): void {
    this.relay.later(() => {
      if (this.open && !this.dead) this.onmessage?.({ data: text });
    });
  }

  /** From the relay, or the network is gone (1006). */
  cut(code: number): void {
    this.relay.later(() => {
      if (!this.open) return;
      this.open = false;
      this.onclose?.({ code });
      this.hungUp();
    });
  }
}

interface FakeRoom {
  key: string;
  host: FakeSocket | null;
  guests: Map<number, FakeSocket>;
}

/** The relay in memory, with the rules of relay/src/worker.ts (tests/relay checks that one itself). */
export class FakeRelay {
  /** False: nobody reaches it. */
  up = true;
  spent = false;
  readonly rooms = new Map<string, FakeRoom>();
  readonly sockets: FakeSocket[] = [];
  private queue: (() => void)[] = [];
  private next = 1;

  later(fn: () => void): void {
    this.queue.push(fn);
  }

  flush(): void {
    for (let fn = this.queue.shift(); fn !== undefined; fn = this.queue.shift()) fn();
  }

  /** Every connection breaks, as in a tunnel. */
  breakAll(): void {
    for (const s of this.sockets) s.cut(1006);
  }

  deps(clock: SessionClock): OnlineDeps {
    const relay: RelayDeps = {
      url: 'wss://relay',
      openSocket: (url, protocols) => this.connect(url, protocols),
      timers: clock,
      now: () => clock.now,
    };
    return {
      openRoom: (options) => new RelayRoom(relay, options),
      joinRoom: (code) => new RelayGuest(relay, code),
    };
  }

  private connect(url: string, protocols: string[]): FakeSocket {
    const socket = new FakeSocket(this);
    this.sockets.push(socket);
    const [, kind, code] = /\/v1\/(host|join)\/(\w+)$/.exec(url) ?? [];
    const room = this.rooms.get(code ?? '');
    if (!this.up) socket.cut(1006);
    else if (this.spent) socket.cut(4429);
    else if (kind === 'host') this.host(socket, code ?? '', protocols[1] ?? '');
    else if (room === undefined) socket.cut(4404);
    else if (room.host === null) socket.cut(4405);
    else this.guest(socket, room, room.host);
    return socket;
  }

  private host(socket: FakeSocket, code: string, key: string): void {
    const room: FakeRoom = this.rooms.get(code) ?? { key, host: null, guests: new Map() };
    this.rooms.set(code, room);
    if (room.key !== key) {
      socket.cut(4403);
      return;
    }
    room.host?.cut(4000);
    for (const g of room.guests.values()) g.cut(4405);
    room.guests.clear();
    room.host = socket;
    socket.heard = (text) => {
      if (text === 'ping') socket.deliver('pong');
      const [, gone, to] = /^(?:-(\d+)$|(\d+):)/.exec(text) ?? [];
      if (gone !== undefined) room.guests.get(Number(gone))?.cut(4001);
      else if (to !== undefined) room.guests.get(Number(to))?.deliver(text.slice(to.length + 1));
    };
    socket.hungUp = () => {
      if (room.host !== socket) return;
      room.host = null;
      for (const g of room.guests.values()) g.cut(4405);
    };
    socket.deliver('ok');
  }

  private guest(socket: FakeSocket, room: FakeRoom, host: FakeSocket): void {
    const id = this.next++;
    room.guests.set(id, socket);
    socket.heard = (text) => {
      if (text === 'ping') socket.deliver('pong');
      else host.deliver(`${id}:${text}`);
    };
    socket.hungUp = () => {
      if (room.guests.delete(id)) host.deliver(`-${id}`);
    };
    socket.deliver('ok');
    host.deliver(`+${id}`);
  }
}
