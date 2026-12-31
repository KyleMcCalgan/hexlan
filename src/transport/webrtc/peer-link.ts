import {
  buildSdp,
  candidateLine,
  err,
  ok,
  parseSdp,
  type Result,
  type SignalError,
  type SignalPayload,
} from '../../protocol';
import {
  Emitter,
  checkSend,
  type SendError,
  type SignalingLink,
  type TransportState,
  type Unsubscribe,
} from '../transport';

/**
 * PeerLink: one WebRTC data-channel connection, signalled by hand (QR or pasted text), with no
 * STUN or TURN. Specification: docs/04-networking/webrtc-architecture.md.
 *
 * The browser APIs are injected through the small interfaces below, so the logic is tested with
 * fakes. NOTHING in this file has been run on a phone: a real-device result is required before any
 * networking item is IMPLEMENTED (AGENTS.md rule 2).
 */

export interface DataChannelLike {
  readonly readyState: string;
  send(data: string): void;
  close(): void;
  onopen: (() => void) | null;
  onclose: (() => void) | null;
  onmessage: ((event: { data: unknown }) => void) | null;
  onerror: (() => void) | null;
}

export interface PeerConnectionLike {
  readonly localDescription: { type: string; sdp: string } | null;
  readonly iceGatheringState: string;
  readonly iceConnectionState: string;
  /** Covers DTLS as well as ICE. */
  readonly connectionState?: string;
  onconnectionstatechange?: (() => void) | null;
  createDataChannel(
    label: string,
    init: { negotiated: boolean; id: number; ordered: boolean },
  ): DataChannelLike;
  createOffer(): Promise<{ type: 'offer'; sdp?: string }>;
  createAnswer(): Promise<{ type: 'answer'; sdp?: string }>;
  setLocalDescription(description: { type: 'offer' | 'answer'; sdp?: string }): Promise<void>;
  setRemoteDescription(description: { type: 'offer' | 'answer'; sdp: string }): Promise<void>;
  /** What was sent and heard, for the report. */
  getStats?(): Promise<{ forEach(each: (entry: unknown) => void): void }>;
  addIceCandidate(candidate: { candidate: string; sdpMid: string }): Promise<void>;
  close(): void;
  onicecandidate: ((event: { candidate: unknown }) => void) | null;
  onicegatheringstatechange: (() => void) | null;
  oniceconnectionstatechange: (() => void) | null;
}

/** Timer functions, injected so tests can run on a fake clock. */
export interface Timers {
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
}

export interface PeerLinkDeps {
  /** Creates the browser's RTCPeerConnection with the given configuration. */
  createPeerConnection(config: {
    iceServers: never[];
    iceCandidatePoolSize: number;
    bundlePolicy: 'max-bundle';
  }): PeerConnectionLike;
  timers: Timers;
  /** Milliseconds, for the times in the connection report. */
  now?: () => number;
}

export type LinkError =
  | SignalError
  | { kind: 'wrong_state'; state: string }
  | { kind: 'wrong_type'; expected: 'offer' | 'answer' }
  | { kind: 'gathering_failed'; detail: string }
  | { kind: 'sdp_rejected'; detail: string };

export const GATHER_AFTER_FIRST_CANDIDATE_MS = 2_000;
export const GATHER_HARD_CAP_MS = 5_000;
export const CONNECT_TIMEOUT_MS = 15_000;
export const DISCONNECTED_TO_CLOSED_MS = 10_000;
/** How long a joining link goes on after its first failed try. The host's code is good for as long. */
export const ANSWER_WAIT_MS = 120_000;

const SAMPLE_MS = 1_000;
/** A joining link that has heard the host this long and is still not open will not be. */
const HEARD_SAMPLES = 20;

/** The checks of one pair of addresses: ours sent, theirs answered, and theirs heard. */
type Checks = [sent: number, answered: number, heard: number];

export interface OfferOptions {
  /** 32-bit random value from the platform's secure RNG. */
  pairingId: number;
  seatHint: number;
  rejoin: boolean;
}

type Phase = 'new' | 'offered' | 'answered' | 'done';

export class PeerLink implements SignalingLink {
  private current: TransportState = 'connecting';
  private phase: Phase = 'new';
  private pairing: { id: number; seatHint: number; rejoin: boolean } | null = null;
  private pc: PeerConnectionLike | null = null;
  private channel: DataChannelLike | null = null;
  private connectTimer: unknown = null;
  private disconnectTimer: unknown = null;
  /** Client side, until the channel has opened: the host's OFFER, for knocking again. */
  private knocking: SignalPayload | null = null;
  private knocks = 0;
  private sampleTimer: unknown = null;
  /** By pair, because the browser forgets the ones it has given up. Null while it has told us nothing. */
  private readonly checks = new Map<string, Checks>();
  private samples = 0;
  private heardSamples = 0;
  private opened = false;
  private readonly trace: string[] = [];
  private startedAt: number | null = null;
  private readonly messages = new Emitter<string>();
  private readonly states = new Emitter<TransportState>();

  constructor(private readonly deps: PeerLinkDeps) {}

  get state(): TransportState {
    return this.current;
  }

  /** The pairing this link was created for, once an offer was made or accepted. */
  get pairingId(): number | null {
    return this.pairing?.id ?? null;
  }

  report(): string[] {
    const lines = [...this.trace];
    if (this.samples === 0 || this.phase === 'offered') return lines;
    const [sent, answered, heard] = this.traffic();
    lines.push(`checks: ${sent} sent, ${answered} answered, ${heard} heard from the other device`);
    if (!this.opened) lines.push(`=> ${verdict(sent, answered, heard)}`);
    return lines;
  }

  unheard(): boolean {
    const [sent, answered, heard] = this.traffic();
    return !this.opened && sent > 0 && answered + heard === 0;
  }

  /** Host side: builds the OFFER payload to show as a QR or text. */
  async createOffer(options: OfferOptions): Promise<Result<SignalPayload, LinkError>> {
    if (this.phase !== 'new') return err({ kind: 'wrong_state', state: this.phase });
    this.pairing = { id: options.pairingId, seatHint: options.seatHint, rejoin: options.rejoin };
    const pc = this.open();
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    const local = await this.gather(pc);
    if (!local.ok) return this.fail(local.error);
    this.note(`found ${found(local.value)}`);
    const payload = this.payloadFrom('offer', local.value);
    if (!payload.ok) return this.fail(payload.error);
    this.note(`this device offers ${addresses(payload.value)}`);
    this.phase = 'offered';
    return payload;
  }

  /** Client side: takes the scanned OFFER and builds the ANSWER payload to show to the host. */
  async acceptOffer(offer: SignalPayload): Promise<Result<SignalPayload, LinkError>> {
    if (this.phase !== 'new') return err({ kind: 'wrong_state', state: this.phase });
    if (offer.type !== 'offer') return err({ kind: 'wrong_type', expected: 'offer' });
    this.pairing = { id: offer.pairingId, seatHint: offer.seatHint, rejoin: offer.rejoin };
    const pc = this.open();
    this.knocking = offer;
    this.note(`other device offers ${addresses(offer)}`);
    try {
      await pc.setRemoteDescription({ type: 'offer', sdp: buildSdp(offer) });
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
    } catch (e) {
      return this.fail({ kind: 'sdp_rejected', detail: describe(e) });
    }
    const local = await this.gather(pc);
    if (!local.ok) return this.fail(local.error);
    this.note(`found ${found(local.value)}`);
    const payload = this.payloadFrom('answer', local.value);
    if (!payload.ok) return this.fail(payload.error);
    this.note(`this device offers ${addresses(payload.value)}`);
    this.phase = 'answered';
    // No connect timer here: a person still has to carry the ANSWER to the host, which takes longer
    // than any connect cap. The cap runs on the host, from the moment it accepts the ANSWER.
    return payload;
  }

  /** Host side: applies the scanned ANSWER. The pairing machine has already matched the pairing id. */
  async acceptAnswer(answer: SignalPayload): Promise<Result<void, LinkError>> {
    if (this.phase !== 'offered' || this.pc === null)
      return err({ kind: 'wrong_state', state: this.phase });
    if (answer.type !== 'answer') return err({ kind: 'wrong_type', expected: 'answer' });
    this.note(`other device offers ${addresses(answer)}`);
    try {
      await this.pc.setRemoteDescription({ type: 'answer', sdp: buildSdp(answer) });
    } catch (e) {
      return this.fail({ kind: 'sdp_rejected', detail: describe(e) });
    }
    this.phase = 'answered';
    this.armConnectTimer();
    return ok(undefined);
  }

  send(text: string): Result<void, SendError> {
    const checked = checkSend(this.current, text);
    if (!checked.ok) return checked;
    if (this.channel?.readyState !== 'open') return err({ kind: 'not_open', state: this.current });
    try {
      this.channel.send(text);
    } catch {
      return err({ kind: 'not_open', state: this.current });
    }
    return ok(undefined);
  }

  close(): void {
    this.teardown('closed by the app');
  }

  onMessage(listener: (text: string) => void): Unsubscribe {
    return this.messages.on(listener);
  }

  onState(listener: (state: TransportState) => void): Unsubscribe {
    return this.states.on(listener);
  }

  // --- internals ------------------------------------------------------------------------------

  private open(): PeerConnectionLike {
    const pc = this.deps.createPeerConnection({
      iceServers: [],
      iceCandidatePoolSize: 0,
      bundlePolicy: 'max-bundle',
    });
    this.pc = pc;
    // Negotiated channel with a fixed id: both sides create it, so the SDP only needs the application section.
    const channel = pc.createDataChannel('game', { negotiated: true, id: 0, ordered: true });
    this.channel = channel;
    channel.onopen = () => {
      this.clearTimer('connectTimer');
      this.knocking = null;
      this.opened = true;
      this.note('channel open');
      this.setState('open');
    };
    channel.onclose = () => {
      this.teardown('channel closed');
    };
    channel.onerror = () => {
      this.teardown('channel error');
    };
    channel.onmessage = (event) => {
      if (typeof event.data === 'string' && this.current !== 'closed')
        this.messages.emit(event.data);
    };
    pc.oniceconnectionstatechange = () => {
      this.note(`ice ${pc.iceConnectionState}`);
      this.onIceState(pc.iceConnectionState);
    };
    pc.onconnectionstatechange = () => {
      this.note(`connection ${pc.connectionState ?? 'unknown'}`);
    };
    this.sample(pc);
    return pc;
  }

  /** Once a second while connecting: afterwards the connection is closed and says nothing any more. */
  private sample(pc: PeerConnectionLike): void {
    if (pc.getStats === undefined) return;
    this.sampleTimer = this.deps.timers.setTimeout(() => {
      void pc
        .getStats?.()
        .then((stats) => {
          if (this.pc !== pc) return;
          stats.forEach((entry) => {
            const s = entry as Record<string, unknown>;
            if (s.type !== 'candidate-pair') return;
            const n = (key: string) => (typeof s[key] === 'number' ? s[key] : 0);
            const now: Checks = [n('requestsSent'), n('responsesReceived'), n('requestsReceived')];
            // The browser starts again at 0 when it drops a pair, but keeps its id.
            const before = this.checks.get(String(s.id)) ?? [0, 0, 0];
            this.checks.set(String(s.id), now.map((v, i) => Math.max(v, before[i] ?? 0)) as Checks);
          });
          this.samples += 1;
          if (this.knocking !== null && this.traffic()[2] > 0) this.heardSamples += 1;
          if (this.heardSamples > HEARD_SAMPLES) this.teardown('heard the host, but not connected');
        })
        .catch(() => undefined);
      if (this.pc === pc && this.current === 'connecting') this.sample(pc);
    }, SAMPLE_MS);
  }

  private traffic(): Checks {
    const sum: Checks = [0, 0, 0];
    for (const [sent, answered, heard] of this.checks.values()) {
      sum[0] += sent;
      sum[1] += answered;
      sum[2] += heard;
    }
    return sum;
  }

  private onIceState(ice: string): void {
    if (this.current === 'closed') return;
    if (this.knocking !== null && (ice === 'failed' || ice === 'disconnected')) {
      this.knockAgain(this.knocking);
    } else if (ice === 'failed' || ice === 'closed') {
      this.teardown(`ice ${ice}`);
    } else if (ice === 'disconnected') {
      // Transient: ICE may recover by itself. The session's heartbeat decides real health.
      if (this.current === 'open') this.setState('unstable');
      this.disconnectTimer ??= this.deps.timers.setTimeout(() => {
        this.teardown('ice stayed disconnected');
      }, DISCONNECTED_TO_CLOSED_MS);
    } else if (ice === 'connected' || ice === 'completed') {
      this.clearTimer('disconnectTimer');
      if (this.current === 'unstable') this.setState('open');
    }
  }

  /**
   * The joining browser starts to look for the host as soon as it has the OFFER and gives up after 15 s, but the host
   * cannot answer before a person has carried the ANSWER over. So that is no failure yet: the connection stays, and
   * the host's addresses are offered again, which also keeps a firewall on this side open for the host. The browser
   * ignores a candidate it knows, hence the new foundation.
   */
  private knockAgain(offer: SignalPayload): void {
    this.connectTimer ??= this.deps.timers.setTimeout(() => {
      this.teardown('the host did not connect');
    }, ANSWER_WAIT_MS);
    this.knocks += 1;
    offer.candidates.forEach((c, i) => {
      const candidate = candidateLine(c, i, this.knocks * 10 + i);
      this.pc?.addIceCandidate({ candidate, sdpMid: '0' }).catch(() => undefined);
    });
  }

  /** Waits for ICE gathering: complete, or 2 s after the first candidate, or 5 s at most. */
  private gather(pc: PeerConnectionLike): Promise<Result<string, LinkError>> {
    return new Promise((resolve) => {
      let settled = false;
      let afterFirst: unknown = null;
      let cap: unknown = null;
      const finish = () => {
        if (settled) return;
        settled = true;
        if (afterFirst !== null) this.deps.timers.clearTimeout(afterFirst);
        if (cap !== null) this.deps.timers.clearTimeout(cap);
        pc.onicecandidate = null;
        pc.onicegatheringstatechange = null;
        const sdp = pc.localDescription?.sdp;
        if (sdp === undefined || sdp === '')
          resolve(err({ kind: 'gathering_failed', detail: 'no local description' }));
        else resolve(ok(sdp));
      };
      cap = this.deps.timers.setTimeout(finish, GATHER_HARD_CAP_MS);
      pc.onicecandidate = (event) => {
        if (event.candidate === null) finish();
        else afterFirst ??= this.deps.timers.setTimeout(finish, GATHER_AFTER_FIRST_CANDIDATE_MS);
      };
      pc.onicegatheringstatechange = () => {
        if (pc.iceGatheringState === 'complete') finish();
      };
      if (pc.iceGatheringState === 'complete') finish();
    });
  }

  private payloadFrom(type: 'offer' | 'answer', sdp: string): Result<SignalPayload, LinkError> {
    const parsed = parseSdp(sdp);
    if (!parsed.ok) return err(parsed.error);
    if (parsed.value.candidates.length === 0) {
      return err({ kind: 'gathering_failed', detail: 'no usable candidates' });
    }
    const p = this.pairing;
    if (p === null) return err({ kind: 'wrong_state', state: this.phase });
    return ok({ type, pairingId: p.id, seatHint: p.seatHint, rejoin: p.rejoin, ...parsed.value });
  }

  private armConnectTimer(): void {
    this.clearTimer('connectTimer');
    this.connectTimer = this.deps.timers.setTimeout(() => {
      if (this.current === 'connecting') this.teardown('not connected in time');
    }, CONNECT_TIMEOUT_MS);
  }

  private clearTimer(which: 'connectTimer' | 'disconnectTimer' | 'sampleTimer'): void {
    const handle = this[which];
    if (handle !== null) this.deps.timers.clearTimeout(handle);
    this[which] = null;
  }

  private note(text: string): void {
    const now = this.deps.now?.() ?? 0;
    this.startedAt ??= now;
    this.trace.push(`${((now - this.startedAt) / 1000).toFixed(1)}s ${text}`);
  }

  private fail(error: LinkError): { ok: false; error: LinkError } {
    this.teardown(error.kind);
    return err(error);
  }

  private teardown(why: string): void {
    if (this.phase !== 'done') this.note(`stopped: ${why}`);
    this.clearTimer('connectTimer');
    this.clearTimer('disconnectTimer');
    this.clearTimer('sampleTimer');
    this.phase = 'done';
    this.knocking = null;
    const { channel, pc } = this;
    this.channel = null;
    this.pc = null;
    if (channel !== null) {
      channel.onopen = null;
      channel.onclose = null;
      channel.onmessage = null;
      channel.onerror = null;
      try {
        channel.close();
      } catch {
        // already closed
      }
    }
    if (pc !== null) {
      pc.oniceconnectionstatechange = null;
      pc.onconnectionstatechange = null;
      try {
        pc.close();
      } catch {
        // already closed
      }
    }
    this.setState('closed');
  }

  private setState(state: TransportState): void {
    if (this.current === state) return;
    this.current = state;
    this.states.emit(state);
  }
}

/** Every address the browser found, also those the code leaves out. */
function found(sdp: string): string {
  const lines = sdp.split(/\r?\n/).filter((line) => line.startsWith('a=candidate:'));
  const seen = lines.map((line) => {
    const [, , protocol, , address, port, , type] = line.split(' ');
    const shown = address?.endsWith('.local') === true ? 'hidden.local' : (address ?? '?');
    return `${shown}:${port ?? '?'} ${protocol?.toLowerCase() ?? '?'} ${type ?? '?'}`;
  });
  return seen.length === 0 ? 'no address' : seen.join(', ');
}

function verdict(sent: number, answered: number, heard: number): string {
  if (answered > 0) return 'the devices reach each other, but the secure connection did not finish';
  if (heard > 0) return 'the other device reaches this one, but does not get or give an answer';
  if (sent > 0) return 'nothing has come back from the other device';
  return 'this browser has sent nothing: it may not be allowed to reach the local network';
}

function addresses(p: SignalPayload): string {
  return p.candidates.map((c) => (c.kind === 'mdns' ? 'a hidden .local name' : c.ip)).join(', ');
}

function describe(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}
