import { describe, expect, it } from 'vitest';
import {
  MAX_MESSAGE_BYTES,
  payloadFromText,
  payloadToText,
  type SignalPayload,
} from '../../protocol';
import { FakePeerConnection, FakeTimers } from '../../../tests/kit/fake-webrtc';
import {
  ANSWER_WAIT_MS,
  CONNECT_TIMEOUT_MS,
  DISCONNECTED_TO_CLOSED_MS,
  GATHER_AFTER_FIRST_CANDIDATE_MS,
  GATHER_HARD_CAP_MS,
  PeerLink,
} from './peer-link';

function setup(pcs: FakePeerConnection[] = []) {
  const timers = new FakeTimers();
  const created: FakePeerConnection[] = [];
  const link = () =>
    new PeerLink({
      timers,
      createPeerConnection: () => {
        const pc = pcs[created.length] ?? new FakePeerConnection();
        created.push(pc);
        return pc;
      },
    });
  return { timers, created, link };
}

function pair(list: FakePeerConnection[]): [FakePeerConnection, FakePeerConnection] {
  const [a, b] = list;
  if (a === undefined || b === undefined) throw new Error('expected two peer connections');
  return [a, b];
}

const OFFER = { pairingId: 0xdeadbeef, seatHint: 1, rejoin: false };

function must<T>(r: { ok: true; value: T } | { ok: false; error: unknown }): T {
  if (!r.ok) throw new Error(`expected ok: ${JSON.stringify(r.error)}`);
  return r.value;
}

describe('PeerLink pairing through the real codec', () => {
  it('host offer to client answer to an open channel, through the pasted text form', async () => {
    const { link, created } = setup();
    const host = link();
    const client = link();
    const offer = must(await host.createOffer(OFFER));
    expect(offer).toMatchObject({
      type: 'offer',
      pairingId: 0xdeadbeef,
      seatHint: 1,
      rejoin: false,
    });
    expect(offer.candidates).toHaveLength(1);

    // What a person would paste or scan.
    const offerText = must(payloadToText(offer));
    const scanned = must(payloadFromText(offerText));
    const answer = must(await client.acceptOffer(scanned));
    expect(answer).toMatchObject({ type: 'answer', pairingId: 0xdeadbeef, seatHint: 1 });
    expect(answer.fingerprint).not.toEqual(offer.fingerprint);

    must(await host.acceptAnswer(must(payloadFromText(must(payloadToText(answer))))));
    expect(host.state).toBe('connecting');

    const [hostPc, clientPc] = pair(created);
    FakePeerConnection.connect(hostPc, clientPc);
    expect(host.state).toBe('open');
    expect(client.state).toBe('open');

    const atClient: string[] = [];
    client.onMessage((m) => atClient.push(m));
    expect(host.send('hello').ok).toBe(true);
    await Promise.resolve();
    expect(atClient).toEqual(['hello']);
  });

  it('the remote description handed to the browser is a standard SDP built from the payload', async () => {
    const { link, created } = setup();
    const host = link();
    const client = link();
    const offer = must(await host.createOffer(OFFER));
    must(await client.acceptOffer(offer));
    const remote = pair(created)[1].remote;
    expect(remote?.type).toBe('offer');
    expect(remote?.sdp).toContain('a=setup:actpass');
    expect(remote?.sdp).toContain('o=- 3735928559 2 IN IP4 127.0.0.1');
    expect(remote?.sdp).toContain(`a=ice-ufrag:${offer.ufrag}`);
  });

  it('configures the peer connection with no ICE servers and a negotiated reliable channel', async () => {
    const seen: unknown[] = [];
    const timers = new FakeTimers();
    const pc = new FakePeerConnection();
    const originalCreate = pc.createDataChannel.bind(pc);
    pc.createDataChannel = (...args: unknown[]) => {
      seen.push(args);
      return originalCreate();
    };
    const link = new PeerLink({
      timers,
      createPeerConnection: (config) => {
        seen.push(config);
        return pc;
      },
    });
    must(await link.createOffer(OFFER));
    expect(seen[0]).toEqual({
      iceServers: [],
      iceCandidatePoolSize: 0,
      bundlePolicy: 'max-bundle',
    });
    expect(seen[1]).toEqual(['game', { negotiated: true, id: 0, ordered: true }]);
  });
});

describe('PeerLink gathering', () => {
  it('finishes 2 s after the first candidate when gathering never completes', async () => {
    const pc = new FakePeerConnection();
    pc.autoGather = false;
    const { link, timers } = setup([pc]);
    const result = link().createOffer(OFFER);
    await Promise.resolve();
    await Promise.resolve();
    pc.onicecandidate?.({ candidate: {} });
    timers.advance(GATHER_AFTER_FIRST_CANDIDATE_MS - 1);
    let done = false;
    void result.then(() => {
      done = true;
    });
    await Promise.resolve();
    expect(done).toBe(false);
    timers.advance(1);
    expect(must(await result).type).toBe('offer');
  });

  it('gives up at the 5 s hard cap and refuses an offer with no usable candidate', async () => {
    const pc = new FakePeerConnection({ candidates: [] });
    pc.autoGather = false;
    const { link, timers } = setup([pc]);
    const l = link();
    const result = l.createOffer(OFFER);
    await Promise.resolve();
    await Promise.resolve();
    timers.advance(GATHER_HARD_CAP_MS);
    const r = await result;
    expect(!r.ok && r.error.kind).toBe('gathering_failed');
    expect(l.state).toBe('closed');
    expect(pc.closed).toBe(true);
  });

  it('asks for the fallback and closes when the SDP has a candidate type we cannot carry', async () => {
    const pc = new FakePeerConnection({
      candidates: ['a=candidate:1 1 udp 1 203.0.113.9 4000 typ srflx raddr 0.0.0.0 rport 0'],
    });
    const { link } = setup([pc]);
    const l = link();
    const r = await l.createOffer(OFFER);
    expect(!r.ok && r.error.kind).toBe('unsupported_sdp');
    expect(l.state).toBe('closed');
  });
});

describe('PeerLink state and timeouts', () => {
  async function openPair() {
    const ctx = setup();
    const host = ctx.link();
    const client = ctx.link();
    const offer = must(await host.createOffer(OFFER));
    const answer = must(await client.acceptOffer(offer));
    must(await host.acceptAnswer(answer));
    const [h, c] = pair(ctx.created);
    return { ...ctx, host, client, h, c };
  }

  it('closes a host link that has not connected within 15 s of accepting the answer', async () => {
    const { host, client, timers } = await openPair();
    timers.advance(CONNECT_TIMEOUT_MS - 1);
    expect(host.state).toBe('connecting');
    timers.advance(1);
    expect(host.state).toBe('closed');
    client.close();
  });

  it('keeps a report of what closed the link, readable afterwards', async () => {
    const { host, h, c } = await openPair();
    FakePeerConnection.connect(h, c);
    h.setIce('failed');
    const report = host.report().join('\n');
    expect(report).toContain('this device offers');
    expect(report).toContain('other device offers');
    expect(report).toContain('stopped: ice failed');
    expect(report.match(/stopped:/g)).toHaveLength(1);
  });

  it('keeps the joining link waiting while its answer is carried to the host', async () => {
    const { link, timers } = setup();
    const host = link();
    const client = link();
    must(await client.acceptOffer(must(await host.createOffer(OFFER))));
    timers.advance(CONNECT_TIMEOUT_MS * 8);
    expect(client.state).toBe('connecting');
  });

  // An iPhone, 2026-12-30: ICE failed 15 s after the scan, while the answer was still being carried to the host.
  it.each(['failed', 'disconnected'])(
    'keeps knocking when the joining side is %s before the host has the answer',
    async (state) => {
      const { link, created, timers } = setup();
      const host = link();
      const client = link();
      const answer = must(await client.acceptOffer(must(await host.createOffer(OFFER))));
      const [h, c] = pair(created);
      timers.advance(15_000);
      c.setIce(state);
      c.setIce('checking');
      timers.advance(15_000);
      c.setIce(state);
      expect(client.state).toBe('connecting');
      expect(c.closed).toBe(false);
      // The same address each time, but new to the browser.
      expect(c.added).toHaveLength(2);
      expect(new Set(c.added.map((line) => line.split(' ')[0])).size).toBe(2);
      expect(new Set(c.added.map((line) => line.split(' ').slice(1).join(' '))).size).toBe(1);

      must(await host.acceptAnswer(answer));
      FakePeerConnection.connect(h, c);
      timers.advance(ANSWER_WAIT_MS * 2);
      expect(client.state).toBe('open');
      // From here on a failure is one.
      c.setIce('failed');
      expect(client.state).toBe('closed');
    },
  );

  it('says who heard whom, also after the browser has forgotten it', async () => {
    const { link, created, timers } = setup();
    const client = link();
    const offer = must(await link().createOffer(OFFER));
    const pc = new FakePeerConnection();
    let stats: unknown[] = [
      { type: 'candidate-pair', id: 'a', requestsSent: 60, responsesReceived: 0 },
      { type: 'transport', id: 't' },
    ];
    Object.assign(pc, { getStats: () => Promise.resolve(stats) });
    created.length = 0;
    const joining = new PeerLink({ timers, createPeerConnection: () => pc });
    must(await joining.acceptOffer(offer));
    const settle = async (ms: number) => {
      for (let t = 0; t < ms; t += 1000) {
        timers.advance(1000);
        await Promise.resolve();
        await Promise.resolve();
      }
    };
    await settle(1000);
    stats = [];
    await settle(3000);
    expect(joining.report().join('\n')).toContain('60 sent, 0 answered, 0 heard');
    expect(joining.report().at(-1)).toContain('nothing has come back');
    expect(joining.unheard()).toBe(true);
    // The host is trying, so waiting two minutes is no use.
    stats = [{ type: 'candidate-pair', id: 'b', requestsSent: 5, requestsReceived: 4 }];
    await settle(25_000);
    expect(joining.state).toBe('closed');
    expect(joining.report().at(-1)).toContain('the other device reaches this one');
    expect(joining.unheard()).toBe(false);
    client.close();
  });

  it('stops knocking when the host never connects, and says so', async () => {
    const { link, created, timers } = setup();
    const client = link();
    must(await client.acceptOffer(must(await link().createOffer(OFFER))));
    pair(created)[1].setIce('failed');
    timers.advance(ANSWER_WAIT_MS - 1);
    expect(client.state).toBe('connecting');
    timers.advance(1);
    expect(client.state).toBe('closed');
    expect(client.report().join()).toContain('the host did not connect');
  });

  it('does not close an opened link at the connect timeout', async () => {
    const { host, h, c, timers } = await openPair();
    FakePeerConnection.connect(h, c);
    timers.advance(CONNECT_TIMEOUT_MS * 2);
    expect(host.state).toBe('open');
  });

  it('turns ICE disconnected into unstable and back, with no reconnecting state', async () => {
    const { host, h, c } = await openPair();
    const states: string[] = [];
    host.onState((s) => states.push(s));
    FakePeerConnection.connect(h, c);
    h.setIce('disconnected');
    expect(host.state).toBe('unstable');
    expect(host.send('still sends').ok).toBe(true);
    h.setIce('connected');
    expect(host.state).toBe('open');
    expect(states).toEqual(['open', 'unstable', 'open']);
  });

  it('closes when disconnected lasts 10 s, and cancels that timer on recovery', async () => {
    const { host, h, c, timers } = await openPair();
    FakePeerConnection.connect(h, c);
    h.setIce('disconnected');
    timers.advance(DISCONNECTED_TO_CLOSED_MS - 1);
    h.setIce('connected');
    timers.advance(DISCONNECTED_TO_CLOSED_MS * 3);
    expect(host.state).toBe('open');
    h.setIce('disconnected');
    timers.advance(DISCONNECTED_TO_CLOSED_MS);
    expect(host.state).toBe('closed');
  });

  it('ICE failed and a closed data channel are terminal and release the connection', async () => {
    const a = await openPair();
    FakePeerConnection.connect(a.h, a.c);
    a.h.setIce('failed');
    expect(a.host.state).toBe('closed');
    expect(a.h.closed).toBe(true);
    const b = await openPair();
    FakePeerConnection.connect(b.h, b.c);
    b.c.channel.close();
    await Promise.resolve();
    expect(b.client.state).toBe('closed');
    expect(b.host.state).toBe('closed');
  });

  it('refuses oversize messages and sends after close, and close is idempotent', async () => {
    const { host, h, c } = await openPair();
    FakePeerConnection.connect(h, c);
    const big = host.send('x'.repeat(MAX_MESSAGE_BYTES + 1));
    expect(!big.ok && big.error.kind).toBe('too_large');
    host.close();
    host.close();
    const late = host.send('x');
    expect(!late.ok && late.error).toEqual({ kind: 'not_open', state: 'closed' });
  });

  it('ignores binary messages and anything arriving after close', async () => {
    const { host, client, h, c } = await openPair();
    FakePeerConnection.connect(h, c);
    const got: string[] = [];
    client.onMessage((m) => got.push(m));
    c.channel.onmessage?.({ data: new ArrayBuffer(4) });
    host.send('ok');
    await Promise.resolve();
    expect(got).toEqual(['ok']);
    client.close();
    c.channel.onmessage?.({ data: 'late' });
    expect(got).toEqual(['ok']);
  });
});

describe('PeerLink misuse', () => {
  it('refuses calls in the wrong order or with the wrong payload type', async () => {
    const { link } = setup();
    const l = link();
    const stray = await l.acceptAnswer({} as SignalPayload);
    expect(!stray.ok && stray.error.kind).toBe('wrong_state');
    must(await l.createOffer(OFFER));
    const again = await l.createOffer(OFFER);
    expect(!again.ok && again.error.kind).toBe('wrong_state');
    const wrong = await l.acceptAnswer({ type: 'offer' } as SignalPayload);
    expect(!wrong.ok && wrong.error).toEqual({ kind: 'wrong_type', expected: 'answer' });
    const client = link();
    const notOffer = await client.acceptOffer({ type: 'answer' } as SignalPayload);
    expect(!notOffer.ok && notOffer.error).toEqual({ kind: 'wrong_type', expected: 'offer' });
  });

  it('reports an SDP the browser rejects and closes the link', async () => {
    const { link, created } = setup();
    const host = link();
    const offer = must(await host.createOffer(OFFER));
    const pc = new FakePeerConnection();
    pc.failSetRemote = new Error('bad fingerprint');
    const client = new PeerLink({ timers: new FakeTimers(), createPeerConnection: () => pc });
    const r = await client.acceptOffer(offer);
    expect(!r.ok && r.error).toEqual({ kind: 'sdp_rejected', detail: 'bad fingerprint' });
    expect(client.state).toBe('closed');
    expect(created).toHaveLength(1);
  });
});
