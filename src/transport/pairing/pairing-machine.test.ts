import { describe, expect, it } from 'vitest';
import type { SignalPayload } from '../../protocol';
import {
  OFFER_TTL_MS,
  clientAnswerReady,
  clientReceiveOffer,
  hostCancel,
  hostConnected,
  hostFailed,
  hostReceiveAnswer,
  hostTick,
  startHostPairing,
} from './pairing-machine';

const fp = (seed: number) => Uint8Array.from({ length: 32 }, (_, i) => (i + seed) & 0xff);
const offer: SignalPayload = {
  type: 'offer',
  pairingId: 7,
  seatHint: 1,
  rejoin: false,
  ufrag: 'u',
  pwd: 'p',
  fingerprint: fp(1),
  candidates: [],
};
const answer: SignalPayload = { ...offer, type: 'answer', fingerprint: fp(9) };

function ready(now = 1000) {
  const r = startHostPairing(offer, now);
  if (!r.ok) throw new Error('start failed');
  return r.value;
}

describe('host pairing', () => {
  it('starts with a 120 s window', () => {
    expect(ready(1000)).toMatchObject({ phase: 'offer_ready', expiresAt: 1000 + OFFER_TTL_MS });
    expect(startHostPairing(answer, 0)).toEqual({ ok: false, error: 'WRONG_TYPE' });
    expect(startHostPairing({ ...offer, seatHint: 4 }, 0)).toEqual({
      ok: false,
      error: 'BAD_SEAT_HINT',
    });
    expect(startHostPairing({ ...offer, seatHint: 0xff }, 0).ok).toBe(true);
  });

  it('accepts the matching answer once and yields a confirmation code', () => {
    const r = hostReceiveAnswer(ready(), answer, 2000);
    expect(r.ok && r.value.phase).toBe('connecting');
    expect(r.ok && r.value.code).toMatch(/^\d{2}$/);
    if (!r.ok) return;
    expect(hostReceiveAnswer(r.value, answer, 2001)).toEqual({ ok: false, error: 'ALREADY_USED' });
    expect(hostConnected(r.value).phase).toBe('joined');
    expect(hostReceiveAnswer(hostConnected(r.value), answer, 2001)).toEqual({
      ok: false,
      error: 'ALREADY_USED',
    });
  });

  it('rejects an expired, wrong-pairing, wrong-type or wrong-seat answer', () => {
    const s = ready(0);
    expect(hostReceiveAnswer(s, answer, OFFER_TTL_MS - 1).ok).toBe(true);
    expect(hostReceiveAnswer(s, answer, OFFER_TTL_MS)).toEqual({ ok: false, error: 'EXPIRED' });
    expect(hostReceiveAnswer(s, { ...answer, pairingId: 8 }, 1)).toEqual({
      ok: false,
      error: 'WRONG_PAIRING',
    });
    expect(hostReceiveAnswer(s, offer, 1)).toEqual({ ok: false, error: 'WRONG_TYPE' });
    expect(hostReceiveAnswer(s, { ...answer, seatHint: 2 }, 1)).toEqual({
      ok: false,
      error: 'SEAT_MISMATCH',
    });
    expect(hostReceiveAnswer(s, { ...answer, rejoin: true }, 1)).toEqual({
      ok: false,
      error: 'SEAT_MISMATCH',
    });
  });

  it('expires on tick, and cancel or failure end it', () => {
    expect(hostTick(ready(0), OFFER_TTL_MS - 1).phase).toBe('offer_ready');
    expect(hostTick(ready(0), OFFER_TTL_MS)).toMatchObject({ phase: 'failed', reason: 'EXPIRED' });
    expect(hostCancel(ready()).phase).toBe('cancelled');
    expect(hostReceiveAnswer(hostCancel(ready()), answer, 1)).toEqual({
      ok: false,
      error: 'NOT_WAITING',
    });
    expect(hostFailed(ready()).phase).toBe('failed');
    const connecting = hostReceiveAnswer(ready(), answer, 1);
    if (!connecting.ok) throw new Error('expected ok');
    const joined = hostConnected(connecting.value);
    expect(hostCancel(joined)).toBe(joined);
  });
});

describe('client pairing', () => {
  it('takes only an offer and shows the same confirmation code as the host', () => {
    expect(clientReceiveOffer(offer)).toEqual({ ok: true, value: offer });
    expect(clientReceiveOffer(answer)).toEqual({ ok: false, error: 'WRONG_TYPE' });
    const c = clientAnswerReady(offer, answer);
    const h = hostReceiveAnswer(ready(), answer, 1);
    expect(c.ok && h.ok && c.value.phase === 'answer_ready' && c.value.code).toBe(
      h.ok && h.value.code,
    );
    expect(clientAnswerReady(offer, { ...answer, pairingId: 9 })).toEqual({
      ok: false,
      error: 'WRONG_PAIRING',
    });
    expect(clientAnswerReady(offer, offer)).toEqual({ ok: false, error: 'WRONG_TYPE' });
  });
});
