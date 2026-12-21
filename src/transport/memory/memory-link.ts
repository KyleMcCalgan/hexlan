import { err, ok, type Result, type SignalPayload } from '../../protocol';
import {
  Emitter,
  checkSend,
  type SendError,
  type SignalingLink,
  type TransportState,
  type Unsubscribe,
} from '../transport';
import type { MemoryNetwork } from './memory-transport';

/**
 * In-memory stand-in for PeerLink: the same offer, answer, accept steps with payloads that survive
 * the real codec and text form, but the "connection" is made by a hub that knows both ends.
 * Used by the session tests so full pairing, rejection and loss are tested without a browser.
 */
export class MemoryLinkHub {
  private readonly pending = new Map<number, MemoryLink>();
  private readonly clients = new Map<number, MemoryLink>();
  private nextFingerprint = 1;

  constructor(readonly network: MemoryNetwork) {}

  /** A new, unconnected link. */
  createLink(): MemoryLink {
    return new MemoryLink(this, this.nextFingerprint++);
  }

  /** @internal */
  registerClient(link: MemoryLink, pairingId: number): void {
    this.clients.set(pairingId, link);
  }

  /** @internal */
  takeClient(pairingId: number): MemoryLink | undefined {
    const link = this.clients.get(pairingId);
    this.clients.delete(pairingId);
    return link;
  }

  /** @internal */
  registerOffer(link: MemoryLink, pairingId: number): void {
    this.pending.set(pairingId, link);
  }

  /** @internal The host accepted an answer: connect the two ends. */
  connect(pairingId: number, client: MemoryLink): boolean {
    const host = this.pending.get(pairingId);
    if (host === undefined) return false;
    this.pending.delete(pairingId);
    host.bind(client);
    client.bind(host);
    return true;
  }
}

export class MemoryLink implements SignalingLink {
  private current: TransportState = 'connecting';
  private peer: MemoryLink | null = null;
  private pairing: number | null = null;
  private readonly messages = new Emitter<string>();
  private readonly states = new Emitter<TransportState>();

  constructor(
    private readonly hub: MemoryLinkHub,
    private readonly id: number,
  ) {}

  get state(): TransportState {
    return this.current;
  }

  get pairingId(): number | null {
    return this.pairing;
  }

  createOffer(o: {
    pairingId: number;
    seatHint: number;
    rejoin: boolean;
  }): Promise<Result<SignalPayload, unknown>> {
    this.pairing = o.pairingId;
    this.hub.registerOffer(this, o.pairingId);
    return Promise.resolve(ok(this.payload('offer', o)));
  }

  acceptOffer(offer: SignalPayload): Promise<Result<SignalPayload, unknown>> {
    this.pairing = offer.pairingId;
    this.hub.registerClient(this, offer.pairingId);
    return Promise.resolve(ok(this.payload('answer', offer)));
  }

  acceptAnswer(answer: SignalPayload): Promise<Result<void, unknown>> {
    // The client end is found through the hub by pairing id, like ICE finding the peer.
    const client = this.hub.takeClient(answer.pairingId);
    if (client === undefined || !this.hub.connect(answer.pairingId, client))
      return Promise.resolve(err('no such pairing'));
    return Promise.resolve(ok(undefined));
  }

  send(text: string): Result<void, SendError> {
    const checked = checkSend(this.current, text);
    if (!checked.ok) return checked;
    const peer = this.peer;
    if (peer === null) return err({ kind: 'not_open', state: this.current });
    this.hub.network.enqueue(peer, text);
    return ok(undefined);
  }

  close(): void {
    if (this.current === 'closed') return;
    this.setState('closed');
    this.peer?.setState('closed');
  }

  onMessage(listener: (text: string) => void): Unsubscribe {
    return this.messages.on(listener);
  }

  onState(listener: (state: TransportState) => void): Unsubscribe {
    return this.states.on(listener);
  }

  /** Test control: like ICE disconnected and recovered. */
  setUnstable(unstable: boolean): void {
    if (this.current === 'closed') return;
    this.setState(unstable ? 'unstable' : 'open');
  }

  /** @internal */
  bind(peer: MemoryLink): void {
    this.peer = peer;
    this.setState('open');
  }

  /** @internal Delivery from the network. */
  receive(text: string): void {
    if (this.current !== 'closed') this.messages.emit(text);
  }

  private setState(state: TransportState): void {
    if (this.current === state) return;
    this.current = state;
    this.states.emit(state);
  }

  private payload(
    type: 'offer' | 'answer',
    from: { pairingId?: number; seatHint: number; rejoin: boolean },
  ): SignalPayload {
    return {
      type,
      pairingId: this.pairing ?? 0,
      seatHint: from.seatHint,
      rejoin: from.rejoin,
      ufrag: `u${String(this.id).padStart(3, '0')}`,
      pwd: `password${String(this.id).padStart(14, '0')}`,
      fingerprint: Uint8Array.from({ length: 32 }, (_, i) => (i * 7 + this.id) & 0xff),
      candidates: [
        { kind: 'ipv4', ip: `192.168.1.${10 + (this.id % 200)}`, port: 50000 + this.id },
      ],
    };
  }
}
