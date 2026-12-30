import { ok, type Result } from '../../protocol';
import {
  Emitter,
  checkSend,
  type SendError,
  type TransportState,
  type Unsubscribe,
} from '../transport';
import {
  RELAY_ANSWER_MS,
  RELAY_PROBE_MS,
  problemOf,
  type RelayDeps,
  type RelayLink,
  type RelayProblem,
  type RelaySocket,
} from './wire';

/** A player's link to the host of a room. Like every Transport it does not come back: a new one is made. */
export class RelayGuest implements RelayLink {
  private current: TransportState = 'connecting';
  private why: RelayProblem | null = null;
  private readonly socket: RelaySocket;
  private readonly timer: unknown;
  private probing: unknown = null;
  private readonly startedAt: number;
  private readonly trace: string[] = [];
  private readonly messages = new Emitter<string>();
  private readonly states = new Emitter<TransportState>();

  constructor(
    private readonly deps: RelayDeps,
    code: string,
  ) {
    this.startedAt = deps.now();
    this.timer = deps.timers.setTimeout(() => {
      this.note('no answer from the relay');
      this.end('unreachable');
    }, RELAY_ANSWER_MS);
    this.socket = deps.openSocket(`${deps.url}/v1/join/${code}`, []);
    this.socket.onmessage = ({ data }) => {
      if (typeof data !== 'string' || this.current === 'closed') return;
      this.stopProbe();
      if (data === 'pong') return;
      if (this.current === 'connecting') {
        if (data !== 'ok') return;
        deps.timers.clearTimeout(this.timer);
        this.note('relay connected');
        this.setState('open');
      } else this.messages.emit(data);
    };
    this.socket.onclose = ({ code: closed }) => {
      if (this.current !== 'closed') this.note(`relay closed the connection (${closed})`);
      // 4001: the host has closed this one player's connection.
      this.end(closed === 4001 ? null : problemOf(closed));
    };
  }

  get state(): TransportState {
    return this.current;
  }

  get problem(): RelayProblem | null {
    return this.why;
  }

  send(text: string): Result<void, SendError> {
    const checked = checkSend(this.current, text);
    if (!checked.ok) return checked;
    this.socket.send(text);
    return ok(undefined);
  }

  close(): void {
    this.end(null);
  }

  probe(): void {
    if (this.current !== 'open' || this.probing !== null) return;
    this.probing = this.deps.timers.setTimeout(() => {
      this.note('silent after the app came back');
      this.end('unreachable');
    }, RELAY_PROBE_MS);
    this.socket.send('ping');
  }

  report(): string[] {
    return [...this.trace];
  }

  onMessage(listener: (text: string) => void): Unsubscribe {
    return this.messages.on(listener);
  }

  onState(listener: (state: TransportState) => void): Unsubscribe {
    return this.states.on(listener);
  }

  private end(problem: RelayProblem | null): void {
    if (this.current === 'closed') return;
    this.why = problem;
    this.deps.timers.clearTimeout(this.timer);
    this.stopProbe();
    this.setState('closed');
    this.socket.close();
  }

  private stopProbe(): void {
    if (this.probing !== null) this.deps.timers.clearTimeout(this.probing);
    this.probing = null;
  }

  private note(text: string): void {
    this.trace.push(`${((this.deps.now() - this.startedAt) / 1000).toFixed(1)}s ${text}`);
  }

  private setState(state: TransportState): void {
    this.current = state;
    this.states.emit(state);
  }
}
