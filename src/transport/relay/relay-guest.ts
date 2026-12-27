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
  private readonly messages = new Emitter<string>();
  private readonly states = new Emitter<TransportState>();

  constructor(
    private readonly deps: RelayDeps,
    code: string,
  ) {
    this.timer = deps.timers.setTimeout(() => {
      this.end('unreachable');
    }, RELAY_ANSWER_MS);
    this.socket = deps.openSocket(`${deps.url}/v1/join/${code}`, []);
    this.socket.onmessage = ({ data }) => {
      if (typeof data !== 'string' || this.current === 'closed') return;
      if (this.current === 'connecting') {
        if (data !== 'ok') return;
        deps.timers.clearTimeout(this.timer);
        this.setState('open');
      } else this.messages.emit(data);
    };
    this.socket.onclose = ({ code: closed }) => {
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
    this.setState('closed');
    this.socket.close();
  }

  private setState(state: TransportState): void {
    this.current = state;
    this.states.emit(state);
  }
}
