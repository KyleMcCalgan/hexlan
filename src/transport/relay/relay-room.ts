import { ok, type Result } from '../../protocol';
import {
  Emitter,
  checkSend,
  type SendError,
  type Transport,
  type TransportState,
  type Unsubscribe,
} from '../transport';
import {
  RELAY_ANSWER_MS,
  RELAY_PROBE_MS,
  RELAY_PROTOCOL,
  problemOf,
  retryDelay,
  type RelayDeps,
  type RelayProblem,
  type RelaySocket,
} from './wire';

const PING_MS = 10_000;
const SILENT_MS = 25_000;

/** `retrying`: it was open and is trying to be again. `closed`: it has given up, and `problem` says why. */
export interface RoomStatus {
  readonly code: string;
  readonly state: 'connecting' | 'open' | 'retrying' | 'closed';
  readonly problem: RelayProblem | null;
}

export interface RoomOptions {
  code: string;
  /** Known to this device only. It keeps the code for this host. */
  key: string;
  onPlayer(link: Transport): void;
  onStatus(status: RoomStatus): void;
}

/** The host's side of a room: one socket, with one Transport for each player. */
export class RelayRoom {
  private state: RoomStatus['state'] = 'connecting';
  private socket: RelaySocket | null = null;
  private readonly players = new Map<string, RoomPlayer>();
  private attempt = 0;
  private lastHeard = 0;
  private answerTimer: unknown = null;
  private retryTimer: unknown = null;
  private probing: unknown = null;
  private readonly pinging: unknown;

  constructor(
    private readonly deps: RelayDeps,
    private readonly options: RoomOptions,
  ) {
    this.pinging = deps.timers.setInterval(() => {
      this.ping();
    }, PING_MS);
    this.connect();
  }

  /** The phone is awake or online again: do not wait for the next attempt. */
  wake(): void {
    if (this.state === 'retrying' && this.socket === null) {
      this.deps.timers.clearTimeout(this.retryTimer);
      this.attempt = 0;
      this.connect();
    } else if (this.state === 'open' && this.probing === null) {
      this.probing = this.deps.timers.setTimeout(() => {
        this.lost('unreachable');
      }, RELAY_PROBE_MS);
      this.socket?.send('ping');
    }
  }

  close(): void {
    this.end(null);
  }

  private connect(): void {
    const socket = this.deps.openSocket(`${this.deps.url}/v1/host/${this.options.code}`, [
      RELAY_PROTOCOL,
      this.options.key,
    ]);
    this.socket = socket;
    this.lastHeard = this.deps.now();
    this.answerTimer = this.deps.timers.setTimeout(() => {
      this.lost('unreachable');
    }, RELAY_ANSWER_MS);
    socket.onmessage = ({ data }) => {
      if (this.socket === socket && typeof data === 'string') this.hear(data);
    };
    socket.onclose = ({ code }) => {
      // 4000: this device hosts in another window now.
      if (this.socket === socket) this.lost(code === 4000 ? 'taken' : problemOf(code));
    };
    this.tell(null);
  }

  private hear(text: string): void {
    this.lastHeard = this.deps.now();
    this.stopProbe();
    if (text === 'pong') return;
    if (text === 'ok') {
      this.deps.timers.clearTimeout(this.answerTimer);
      this.attempt = 0;
      this.state = 'open';
      this.tell(null);
      return;
    }
    const match = /^(?:([+-])(\d+)$|(\d+):)/.exec(text);
    if (match === null) return;
    const id = match[2] ?? match[3] ?? '';
    if (match[1] === '+') {
      const player = new RoomPlayer(
        (message) => this.socket?.send(`${id}:${message}`),
        () => {
          if (this.players.delete(id)) this.socket?.send(`-${id}`);
        },
      );
      this.players.set(id, player);
      this.options.onPlayer(player);
    } else if (match[1] === '-') {
      const player = this.players.get(id);
      this.players.delete(id);
      player?.close();
    } else this.players.get(id)?.receive(text.slice(match[0].length));
  }

  private ping(): void {
    if (this.state !== 'open') return;
    if (this.deps.now() - this.lastHeard > SILENT_MS) this.lost('unreachable');
    else this.socket?.send('ping');
  }

  private lost(problem: RelayProblem): void {
    // One that never opened says so at once; one that was open keeps trying unless that is no use.
    const hopeless = this.state === 'connecting' || problem === 'spent' || problem === 'taken';
    if (hopeless) {
      this.end(problem);
      return;
    }
    this.state = 'retrying';
    this.hangUp();
    this.retryTimer = this.deps.timers.setTimeout(() => {
      this.connect();
    }, retryDelay(this.attempt++));
    this.tell(problem);
  }

  private end(problem: RelayProblem | null): void {
    if (this.state === 'closed') return;
    this.state = 'closed';
    this.deps.timers.clearInterval(this.pinging);
    this.deps.timers.clearTimeout(this.retryTimer);
    this.hangUp();
    this.tell(problem);
  }

  private stopProbe(): void {
    if (this.probing !== null) this.deps.timers.clearTimeout(this.probing);
    this.probing = null;
  }

  private hangUp(): void {
    this.deps.timers.clearTimeout(this.answerTimer);
    this.stopProbe();
    const { socket } = this;
    this.socket = null;
    const players = [...this.players.values()];
    this.players.clear();
    for (const player of players) player.close();
    socket?.close();
  }

  private tell(problem: RelayProblem | null): void {
    this.options.onStatus({ code: this.options.code, state: this.state, problem });
  }
}

class RoomPlayer implements Transport {
  private current: TransportState = 'open';
  private readonly messages = new Emitter<string>();
  private readonly states = new Emitter<TransportState>();

  constructor(
    private readonly post: (text: string) => void,
    private readonly hangUp: () => void,
  ) {}

  get state(): TransportState {
    return this.current;
  }

  send(text: string): Result<void, SendError> {
    const checked = checkSend(this.current, text);
    if (!checked.ok) return checked;
    this.post(text);
    return ok(undefined);
  }

  close(): void {
    if (this.current === 'closed') return;
    this.current = 'closed';
    this.hangUp();
    this.states.emit('closed');
  }

  receive(text: string): void {
    if (this.current !== 'closed') this.messages.emit(text);
  }

  onMessage(listener: (text: string) => void): Unsubscribe {
    return this.messages.on(listener);
  }

  onState(listener: (state: TransportState) => void): Unsubscribe {
    return this.states.on(listener);
  }
}
