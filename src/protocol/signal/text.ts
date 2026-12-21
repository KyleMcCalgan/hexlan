import { err, ok, type Result } from '../result';
import type { SignalError } from './types';

/**
 * The text form of a payload for pasting or reading out (docs/04-networking/signalling.md, channel 4).
 * base64url of the same bytes. The first byte is the codec magic, so the form is self-identifying.
 */
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

function char(i: number): string {
  return ALPHABET.charAt(i);
}

export function toText(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i] ?? 0;
    const b = bytes[i + 1] ?? 0;
    const c = bytes[i + 2] ?? 0;
    const n = (a << 16) | (b << 8) | c;
    out += char((n >>> 18) & 63);
    out += char((n >>> 12) & 63);
    if (i + 1 < bytes.length) out += char((n >>> 6) & 63);
    if (i + 2 < bytes.length) out += char(n & 63);
  }
  return out;
}

/** Accepts the text with surrounding whitespace or line breaks (as pasted from a chat). */
export function fromText(text: string): Result<Uint8Array, SignalError> {
  const clean = text.replace(/\s+/g, '').replace(/=+$/, '');
  if (clean.length === 0 || clean.length > 400 || clean.length % 4 === 1)
    return err({ kind: 'bad_text' });
  const out: number[] = [];
  let acc = 0;
  let bits = 0;
  for (const ch of clean) {
    const v = ALPHABET.indexOf(ch);
    if (v < 0) return err({ kind: 'bad_text' });
    acc = (acc << 6) | v;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out.push((acc >>> bits) & 0xff);
      acc &= (1 << bits) - 1;
    }
  }
  return ok(Uint8Array.from(out));
}
