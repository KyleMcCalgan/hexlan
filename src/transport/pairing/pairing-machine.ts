import { confirmationCode, err, ok, type Result, type SignalPayload } from '../../protocol';

/**
 * The pairing state machines: what each device allows during the QR exchange.
 * Specification: docs/04-networking/qr-connection-flow.md and session-and-identity.md.
 * Pure: the clock is passed in. They only decide; a PeerLink does the connecting.
 */

/** An OFFER is valid for 120 seconds and answers once. */
export const OFFER_TTL_MS = 120_000;

export type PairingError =
  | 'EXPIRED'
  | 'WRONG_PAIRING'
  | 'WRONG_TYPE'
  | 'ALREADY_USED'
  | 'SEAT_MISMATCH'
  | 'NOT_WAITING'
  | 'BAD_SEAT_HINT';

export type HostPairing =
  | { phase: 'offer_ready'; offer: SignalPayload; expiresAt: number }
  | { phase: 'connecting'; offer: SignalPayload; answer: SignalPayload; code: string }
  | { phase: 'joined'; offer: SignalPayload }
  | { phase: 'failed'; offer: SignalPayload; reason: PairingError | 'CONNECT_FAILED' }
  | { phase: 'cancelled'; offer: SignalPayload };

/** Host: a fresh OFFER was created and is on screen. */
export function startHostPairing(
  offer: SignalPayload,
  nowMs: number,
): Result<HostPairing, PairingError> {
  if (offer.type !== 'offer') return err('WRONG_TYPE');
  if (offer.seatHint !== 0xff && offer.seatHint > 3) return err('BAD_SEAT_HINT');
  return ok({ phase: 'offer_ready', offer, expiresAt: nowMs + OFFER_TTL_MS });
}

/**
 * Host: an ANSWER was scanned or pasted. It is accepted only while the offer is ready and unexpired,
 * only once, and only if it echoes this offer's pairing id and seat hint.
 */
export function hostReceiveAnswer(
  state: HostPairing,
  answer: SignalPayload,
  nowMs: number,
): Result<Extract<HostPairing, { phase: 'connecting' }>, PairingError> {
  if (state.phase === 'connecting' || state.phase === 'joined') return err('ALREADY_USED');
  if (state.phase !== 'offer_ready') return err('NOT_WAITING');
  if (nowMs >= state.expiresAt) return err('EXPIRED');
  if (answer.type !== 'answer') return err('WRONG_TYPE');
  if (answer.pairingId !== state.offer.pairingId) return err('WRONG_PAIRING');
  if (answer.seatHint !== state.offer.seatHint || answer.rejoin !== state.offer.rejoin)
    return err('SEAT_MISMATCH');
  return ok({
    phase: 'connecting',
    offer: state.offer,
    answer,
    code: confirmationCode(state.offer, answer),
  });
}

/** Host: the screen's countdown. An unanswered offer expires. */
export function hostTick(state: HostPairing, nowMs: number): HostPairing {
  if (state.phase === 'offer_ready' && nowMs >= state.expiresAt)
    return { phase: 'failed', offer: state.offer, reason: 'EXPIRED' };
  return state;
}

export function hostConnected(state: HostPairing): HostPairing {
  return state.phase === 'connecting' ? { phase: 'joined', offer: state.offer } : state;
}

export function hostFailed(state: HostPairing): HostPairing {
  return state.phase === 'connecting' || state.phase === 'offer_ready'
    ? { phase: 'failed', offer: state.offer, reason: 'CONNECT_FAILED' }
    : state;
}

export function hostCancel(state: HostPairing): HostPairing {
  return state.phase === 'joined' ? state : { phase: 'cancelled', offer: state.offer };
}

export type ClientPairing =
  | { phase: 'scanning' }
  | { phase: 'answer_ready'; offer: SignalPayload; answer: SignalPayload; code: string }
  | { phase: 'joined' }
  | { phase: 'failed'; reason: 'CONNECT_FAILED' };

/** Client: a scanned OFFER must be an offer. The client cannot know its age; only the host enforces the TTL. */
export function clientReceiveOffer(offer: SignalPayload): Result<SignalPayload, PairingError> {
  return offer.type === 'offer' ? ok(offer) : err('WRONG_TYPE');
}

/** Client: the ANSWER is built; show it to the host with the same confirmation code the host will see. */
export function clientAnswerReady(
  offer: SignalPayload,
  answer: SignalPayload,
): Result<ClientPairing, PairingError> {
  if (answer.type !== 'answer') return err('WRONG_TYPE');
  if (answer.pairingId !== offer.pairingId) return err('WRONG_PAIRING');
  return ok({ phase: 'answer_ready', offer, answer, code: confirmationCode(offer, answer) });
}
