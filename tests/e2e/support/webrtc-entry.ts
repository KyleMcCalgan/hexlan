// Bundled for the browser by tests/e2e/webrtc.spec.ts. It runs the real PeerLink on the browser's own
// RTCPeerConnection, between two links in one page, through the real signalling codec and text form.
import {
  MAX_MESSAGE_BYTES,
  confirmationCode,
  encodeCompact,
  payloadFromText,
  payloadToText,
  type SignalPayload,
} from '../../../src/protocol';
import { PeerLink, type PeerConnectionLike, type TransportState } from '../../../src/transport';

export interface LoopbackSummary {
  offerBytes: number;
  answerBytes: number;
  offerCandidateKinds: string[];
  codesMatch: boolean;
  openMs: number;
  echoOk: boolean;
  bigMessageOk: boolean;
  closePropagated: boolean;
}

function makeLink(): PeerLink {
  return new PeerLink({
    createPeerConnection: (config) =>
      new RTCPeerConnection(config) as unknown as PeerConnectionLike,
    timers: {
      setTimeout: (fn, ms) => window.setTimeout(fn, ms),
      clearTimeout: (h) => {
        window.clearTimeout(h as number);
      },
    },
  });
}

function unwrap<T>(r: { ok: true; value: T } | { ok: false; error: unknown }, what: string): T {
  if (!r.ok) throw new Error(`${what}: ${JSON.stringify(r.error)}`);
  return r.value;
}

function waitFor<T>(
  register: (done: (v: T) => void) => void,
  ms: number,
  what: string,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = window.setTimeout(() => {
      reject(new Error(`timeout waiting for ${what}`));
    }, ms);
    register((v) => {
      window.clearTimeout(t);
      resolve(v);
    });
  });
}

async function runLoopback(): Promise<LoopbackSummary> {
  const host = makeLink();
  const client = makeLink();
  const started = performance.now();

  const offer = unwrap(
    await host.createOffer({ pairingId: 0x1badcafe, seatHint: 1, rejoin: false }),
    'createOffer',
  );
  const offerText = unwrap(payloadToText(offer), 'offer text');
  const scannedOffer = unwrap(payloadFromText(offerText), 'offer decode');
  const answer = unwrap(await client.acceptOffer(scannedOffer), 'acceptOffer');
  const answerText = unwrap(payloadToText(answer), 'answer text');
  const scannedAnswer = unwrap(payloadFromText(answerText), 'answer decode');

  const hostOpen = waitFor<TransportState>(
    (done) =>
      host.onState((s) => {
        if (s === 'open') done(s);
      }),
    15_000,
    'host open',
  );
  const clientOpen = waitFor<TransportState>(
    (done) =>
      client.onState((s) => {
        if (s === 'open') done(s);
      }),
    15_000,
    'client open',
  );
  unwrap(await host.acceptAnswer(scannedAnswer), 'acceptAnswer');
  await Promise.all([hostOpen, clientOpen]);
  const openMs = Math.round(performance.now() - started);

  const echo = waitFor<string>((done) => client.onMessage(done), 5_000, 'echo');
  host.send('hello from host');
  const echoOk = (await echo) === 'hello from host';

  const big = 'x'.repeat(MAX_MESSAGE_BYTES);
  const bigGot = waitFor<string>((done) => host.onMessage(done), 5_000, 'big message');
  unwrap(client.send(big), 'send big');
  const bigMessageOk = (await bigGot) === big;

  const closed = waitFor<boolean>(
    (done) =>
      client.onState((s) => {
        if (s === 'closed') done(true);
      }),
    10_000,
    'close',
  );
  host.close();
  const closePropagated = await closed;

  const bytes = (p: SignalPayload) => {
    const r = encodeCompact(p);
    return r.ok ? r.value.length : -1;
  };
  return {
    offerBytes: bytes(offer),
    answerBytes: bytes(answer),
    offerCandidateKinds: offer.candidates.map((c) => c.kind),
    codesMatch: confirmationCode(offer, answer) === confirmationCode(scannedOffer, scannedAnswer),
    openMs,
    echoOk,
    bigMessageOk,
    closePropagated,
  };
}

/**
 * The joining side cannot reach the host, as behind a firewall, and the ANSWER takes `waitMs` to get there. Needs the
 * camera: hidden addresses leave nothing to try.
 */
async function runSlowAnswer(waitMs: number): Promise<string[]> {
  const host = makeLink();
  const client = makeLink();
  const offer = unwrap(
    await host.createOffer({ pairingId: 0x1badcafe, seatHint: 1, rejoin: false }),
    'createOffer',
  );
  // No IPv6: it would be a second way in.
  const candidates = offer.candidates
    .filter((c) => c.kind === 'ipv4')
    .map((c) => ({ ...c, ip: c.ip.replace(/\d+$/, '253'), port: 50_009 }));
  const answer = unwrap(await client.acceptOffer({ ...offer, candidates }), 'acceptOffer');
  await new Promise((done) => window.setTimeout(done, waitMs));
  if (client.state !== 'connecting') return client.report();
  const opened = waitFor<TransportState>((done) => client.onState(done), 10_000, 'client open');
  unwrap(await host.acceptAnswer(answer), 'acceptAnswer');
  await opened;
  return client.report();
}

Object.assign(window, { runLoopback, runSlowAnswer });
