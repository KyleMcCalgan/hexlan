import { payloadFromText, type SignalError } from '../protocol';

/**
 * What a scanned or pasted pairing text turns out to be, before anything is done with it. The UI
 * uses this to refuse a QR code that is not ours, is damaged, is from another app version or is for
 * the other step (a joining phone's code where the host's is needed), and to say what it found.
 */
export type PairingTextCheck =
  | {
      ok: true;
      kind: 'offer' | 'answer';
      rejoin: boolean;
      /** The seat number (0 to 3) a host code offers, or null for "any free seat" or an answer. */
      seat: number | null;
    }
  | {
      ok: false;
      reason: 'not_a_code' | 'damaged' | 'wrong_version' | 'wrong_kind';
      /** For `wrong_kind`: what the text actually is. */
      found?: 'offer' | 'answer';
    };

function reasonOf(error: SignalError): 'not_a_code' | 'damaged' | 'wrong_version' {
  switch (error.kind) {
    case 'bad_text':
    case 'bad_magic':
    case 'too_short':
      return 'not_a_code';
    case 'unsupported_version':
      return 'wrong_version';
    default:
      return 'damaged';
  }
}

export function inspectPairingText(text: string, expected: 'offer' | 'answer'): PairingTextCheck {
  const parsed = payloadFromText(text);
  if (!parsed.ok) return { ok: false, reason: reasonOf(parsed.error) };
  const p = parsed.value;
  if (p.type !== expected) return { ok: false, reason: 'wrong_kind', found: p.type };
  return {
    ok: true,
    kind: p.type,
    rejoin: p.rejoin,
    seat: p.type === 'offer' && p.seatHint <= 3 ? p.seatHint : null,
  };
}
