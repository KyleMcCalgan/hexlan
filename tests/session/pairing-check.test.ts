import { describe, expect, it } from 'vitest';
import { presetConfig } from '../../src/engine';
import { inspectPairingText, ClientSession } from '../../src/session';
import { newTable } from '../kit/session-kit';

describe('inspectPairingText', () => {
  it('recognises a host code and an answer, and says which seat the host code is for', async () => {
    const t = await newTable({ config: presetConfig('standard', 3) });
    const pairing = await t.host.addPlayer();
    if (!pairing.ok) throw new Error('no offer');
    expect(inspectPairingText(pairing.handle.offerText, 'offer')).toEqual({
      ok: true,
      kind: 'offer',
      rejoin: false,
      seat: 1,
    });
    // Whitespace from a chat app is fine.
    expect(inspectPairingText(`  ${pairing.handle.offerText}\n`, 'offer').ok).toBe(true);
    const joined = await ClientSession.join(t.deps, {
      offerText: pairing.handle.offerText,
      name: 'Bo',
    });
    if (!joined.ok) throw new Error('join');
    expect(inspectPairingText(joined.session.answerText, 'answer')).toEqual({
      ok: true,
      kind: 'answer',
      rejoin: false,
      seat: null,
    });
  });

  it('refuses the code of the other step and says what it was', async () => {
    const t = await newTable({ config: presetConfig('standard', 3) });
    const pairing = await t.host.addPlayer();
    if (!pairing.ok) throw new Error('no offer');
    const joined = await ClientSession.join(t.deps, {
      offerText: pairing.handle.offerText,
      name: 'Bo',
    });
    if (!joined.ok) throw new Error('join');
    expect(inspectPairingText(pairing.handle.offerText, 'answer')).toEqual({
      ok: false,
      reason: 'wrong_kind',
      found: 'offer',
    });
    expect(inspectPairingText(joined.session.answerText, 'offer')).toEqual({
      ok: false,
      reason: 'wrong_kind',
      found: 'answer',
    });
  });

  it('refuses things that are not a code at all', () => {
    for (const text of ['', 'hello world', 'https://example.com/?q=1', '{"a":1}', '12345678']) {
      const r = inspectPairingText(text, 'offer');
      expect(r.ok).toBe(false);
    }
    expect(inspectPairingText('hello world', 'offer')).toMatchObject({ reason: 'not_a_code' });
  });

  it('refuses a code that is cut off or has a flipped character as damaged', async () => {
    const t = await newTable({ config: presetConfig('standard', 3) });
    const pairing = await t.host.addPlayer();
    if (!pairing.ok) throw new Error('no offer');
    const text = pairing.handle.offerText;
    const cut = inspectPairingText(text.slice(0, text.length - 10), 'offer');
    expect(cut.ok).toBe(false);
    const mid = Math.floor(text.length / 2);
    const flipped = text.slice(0, mid) + (text[mid] === 'A' ? 'B' : 'A') + text.slice(mid + 1);
    expect(inspectPairingText(flipped, 'offer')).toMatchObject({ ok: false, reason: 'damaged' });
  });
});
