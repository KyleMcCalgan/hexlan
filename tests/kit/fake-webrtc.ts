import type { DataChannelLike, PeerConnectionLike, Timers } from '../../src/transport';

/** A manual clock: timers fire only when the test advances time. */
export class FakeTimers implements Timers {
  now = 0;
  private next = 1;
  private scheduled = new Map<number, { at: number; fn: () => void }>();

  setTimeout(fn: () => void, ms: number): unknown {
    const id = this.next++;
    this.scheduled.set(id, { at: this.now + ms, fn });
    return id;
  }

  clearTimeout(handle: unknown): void {
    if (typeof handle === 'number') this.scheduled.delete(handle);
  }

  advance(ms: number): void {
    const target = this.now + ms;
    for (;;) {
      const due = [...this.scheduled.entries()]
        .filter(([, t]) => t.at <= target)
        .sort((a, b) => a[1].at - b[1].at);
      const first = due[0];
      if (first === undefined) break;
      this.now = first[1].at;
      this.scheduled.delete(first[0]);
      first[1].fn();
    }
    this.now = target;
  }

  get pending(): number {
    return this.scheduled.size;
  }
}

export class FakeChannel implements DataChannelLike {
  readyState = 'connecting';
  onopen: (() => void) | null = null;
  onclose: (() => void) | null = null;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onerror: (() => void) | null = null;
  sent: string[] = [];
  peer: FakeChannel | null = null;

  send(data: string): void {
    if (this.readyState !== 'open') throw new Error('InvalidStateError');
    this.sent.push(data);
    const peer = this.peer;
    if (peer !== null) queueMicrotask(() => peer.onmessage?.({ data }));
  }

  close(): void {
    if (this.readyState === 'closed') return;
    this.readyState = 'closed';
    this.onclose?.();
    const peer = this.peer;
    if (peer !== null && peer.readyState !== 'closed') {
      peer.readyState = 'closed';
      queueMicrotask(() => peer.onclose?.());
    }
  }

  open(): void {
    this.readyState = 'open';
    this.onopen?.();
  }
}

export interface FakeSdpOptions {
  candidates?: string[];
  fingerprintSeed?: number;
}

let counter = 0;

/** A scriptable RTCPeerConnection stand-in. Two of them can be wired together with `FakePeerConnection.connect`. */
export class FakePeerConnection implements PeerConnectionLike {
  localDescription: { type: string; sdp: string } | null = null;
  remote: { type: string; sdp: string } | null = null;
  iceGatheringState = 'new';
  iceConnectionState = 'new';
  onicecandidate: ((event: { candidate: unknown }) => void) | null = null;
  onicegatheringstatechange: (() => void) | null = null;
  oniceconnectionstatechange: (() => void) | null = null;
  channel = new FakeChannel();
  closed = false;
  failSetRemote: Error | null = null;
  /** When false, gathering never completes by itself (the test drives it). */
  autoGather = true;
  readonly id = ++counter;

  constructor(private readonly options: FakeSdpOptions = {}) {}

  createDataChannel(): FakeChannel {
    return this.channel;
  }

  createOffer(): Promise<{ type: 'offer'; sdp: string }> {
    return Promise.resolve({ type: 'offer', sdp: this.sdp('actpass') });
  }

  createAnswer(): Promise<{ type: 'answer'; sdp: string }> {
    return Promise.resolve({ type: 'answer', sdp: this.sdp('active') });
  }

  setLocalDescription(d: { type: 'offer' | 'answer'; sdp?: string }): Promise<void> {
    this.localDescription = { type: d.type, sdp: d.sdp ?? '' };
    this.iceGatheringState = 'gathering';
    if (this.autoGather) {
      queueMicrotask(() => {
        this.onicecandidate?.({ candidate: {} });
        this.iceGatheringState = 'complete';
        this.onicegatheringstatechange?.();
        this.onicecandidate?.({ candidate: null });
      });
    }
    return Promise.resolve();
  }

  setRemoteDescription(d: { type: 'offer' | 'answer'; sdp: string }): Promise<void> {
    if (this.failSetRemote !== null) return Promise.reject(this.failSetRemote);
    this.remote = d;
    return Promise.resolve();
  }

  /** Candidates offered after the description. */
  added: string[] = [];
  addIceCandidate({ candidate }: { candidate: string }): Promise<void> {
    this.added.push(candidate);
    return Promise.resolve();
  }

  close(): void {
    this.closed = true;
    this.iceConnectionState = 'closed';
  }

  setIce(state: string): void {
    this.iceConnectionState = state;
    this.oniceconnectionstatechange?.();
  }

  /** Wires two fake connections together and opens both data channels. */
  static connect(a: FakePeerConnection, b: FakePeerConnection): void {
    a.channel.peer = b.channel;
    b.channel.peer = a.channel;
    a.iceConnectionState = 'connected';
    b.iceConnectionState = 'connected';
    a.channel.open();
    b.channel.open();
  }

  private sdp(setup: string): string {
    const seed = this.options.fingerprintSeed ?? this.id;
    const fp = Array.from({ length: 32 }, (_, i) =>
      ((i * 7 + seed) & 0xff).toString(16).toUpperCase().padStart(2, '0'),
    ).join(':');
    const candidates = this.options.candidates ?? [
      `a=candidate:1 1 udp 2113937151 192.168.1.${10 + this.id} ${50000 + this.id} typ host generation 0`,
    ];
    return [
      'v=0',
      'o=- 1 2 IN IP4 127.0.0.1',
      's=-',
      't=0 0',
      'a=group:BUNDLE 0',
      'm=application 9 UDP/DTLS/SCTP webrtc-datachannel',
      'c=IN IP4 0.0.0.0',
      ...candidates,
      `a=ice-ufrag:u${String(this.id).padStart(3, '0')}`,
      `a=ice-pwd:password${String(this.id).padStart(14, '0')}`,
      `a=fingerprint:sha-256 ${fp}`,
      `a=setup:${setup}`,
      'a=mid:0',
      'a=sctp-port:5000',
      '',
    ].join('\r\n');
  }
}
