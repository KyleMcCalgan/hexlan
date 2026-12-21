import { err, ok, type Result } from '../../protocol';
import {
  Emitter,
  checkSend,
  type SendError,
  type Transport,
  type TransportState,
  type Unsubscribe,
} from '../transport';

/**
 * In-memory transport for tests and bots. A `MemoryNetwork` owns a virtual clock and the in-flight
 * messages, so tests control delay, loss and disconnection deterministically (no real timers).
 * Messages are delivered in order per direction, like the real channel.
 */
export interface MemoryNetworkOptions {
  /** One-way delay in virtual milliseconds. Default 0. */
  latencyMs?: number;
  /** Return true to drop a message. `index` counts every message sent on the network. Default: never. */
  drop?: (text: string, index: number) => boolean;
}

/** Anything that can receive a delivered message. */
export interface Deliverable {
  receive(text: string): void;
}

interface InFlight {
  at: number;
  seq: number;
  to: Deliverable;
  text: string;
}

export class MemoryNetwork {
  private clock = 0;
  private seq = 0;
  private sent = 0;
  private queue: InFlight[] = [];
  latencyMs: number;
  drop: (text: string, index: number) => boolean;

  constructor(options: MemoryNetworkOptions = {}) {
    this.latencyMs = options.latencyMs ?? 0;
    this.drop = options.drop ?? (() => false);
  }

  /** Virtual time in milliseconds. */
  get now(): number {
    return this.clock;
  }

  /** Number of messages still in flight. */
  get pending(): number {
    return this.queue.length;
  }

  /** Creates two connected, already open transports. */
  pair(): [MemoryTransport, MemoryTransport] {
    const a = new MemoryTransport(this);
    const b = new MemoryTransport(this);
    a.attach(b);
    b.attach(a);
    return [a, b];
  }

  /** @internal Called by a transport's `send`. */
  enqueue(to: Deliverable, text: string): void {
    const index = this.sent++;
    if (this.drop(text, index)) return;
    this.queue.push({ at: this.clock + this.latencyMs, seq: this.seq++, to, text });
  }

  /** Moves virtual time forward and delivers every message that has become due, in order. */
  advance(ms: number): void {
    this.clock += ms;
    this.deliverDue();
  }

  /** Delivers everything due now (use with latency 0). Messages sent by listeners are delivered too. */
  flush(): void {
    this.deliverDue();
  }

  private deliverDue(): void {
    for (;;) {
      const due = this.queue
        .filter((m) => m.at <= this.clock)
        .sort((x, y) => x.at - y.at || x.seq - y.seq);
      const next = due[0];
      if (next === undefined) return;
      this.queue = this.queue.filter((m) => m !== next);
      next.to.receive(next.text);
    }
  }
}

export class MemoryTransport implements Transport {
  private current: TransportState = 'open';
  private peer: MemoryTransport | null = null;
  private readonly messages = new Emitter<string>();
  private readonly states = new Emitter<TransportState>();

  constructor(private readonly network: MemoryNetwork) {}

  get state(): TransportState {
    return this.current;
  }

  /** @internal */
  attach(peer: MemoryTransport): void {
    this.peer = peer;
  }

  send(text: string): Result<void, SendError> {
    const checked = checkSend(this.current, text);
    if (!checked.ok) return checked;
    if (this.peer === null) return err({ kind: 'not_open', state: this.current });
    this.network.enqueue(this.peer, text);
    return ok(undefined);
  }

  close(): void {
    if (this.current === 'closed') return;
    this.setState('closed');
    // The other side learns about it, like a closed data channel.
    this.peer?.setState('closed');
  }

  onMessage(listener: (text: string) => void): Unsubscribe {
    return this.messages.on(listener);
  }

  onState(listener: (state: TransportState) => void): Unsubscribe {
    return this.states.on(listener);
  }

  /** Test control: marks this side `unstable` or back to `open`, like ICE disconnected and recovered. */
  setUnstable(unstable: boolean): void {
    if (this.current === 'closed') return;
    this.setState(unstable ? 'unstable' : 'open');
  }

  /** @internal Delivery from the network. A closed transport drops what arrives. */
  receive(text: string): void {
    if (this.current === 'closed') return;
    this.messages.emit(text);
  }

  private setState(state: TransportState): void {
    if (this.current === state) return;
    this.current = state;
    this.states.emit(state);
  }
}
