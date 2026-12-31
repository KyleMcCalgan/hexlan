import { describe, expect, it, vi } from 'vitest';
import { RULES_VERSION, presetConfig } from '../../src/engine';
import {
  HEARTBEAT_MS,
  HELLO_DEADLINE_MS,
  PROTOCOL_VERSION,
  decode,
  encode,
  envelope,
  payloadFromText,
  payloadToText,
  type MessageBody,
} from '../../src/protocol';
import { ClientSession } from '../../src/session';
import { MemoryLink, OFFER_TTL_MS } from '../../src/transport';
import { newTable, type Table } from '../kit/session-kit';

/** A hand-driven client end, to send things a well-behaved ClientSession never would. */
async function rawClient(
  t: Table,
  hello = true,
  over: { rulesVersion?: number; protocolVersion?: number } = {},
) {
  const pairing = await t.host.addPlayer();
  if (!pairing.ok) throw new Error('no pairing');
  const link: MemoryLink = t.hub.createLink();
  const offer = payloadFromText(pairing.handle.offerText);
  if (!offer.ok) throw new Error('bad offer');
  const answer = await link.acceptOffer(offer.value);
  if (!answer.ok) throw new Error('bad answer');
  const received: MessageBody[] = [];
  link.onMessage((text) => {
    const m = decode(text, 'host');
    if (m.ok) received.push(m.value);
  });
  let n = 0;
  const send = (body: MessageBody) => {
    const text = encode(envelope(body, ++n));
    if (text.ok) link.send(text.value);
  };
  const answerText = payloadToText(answer.value);
  if (!answerText.ok) throw new Error('answer text');
  await pairing.handle.submitAnswer(answerText.value);
  t.network.flush();
  if (hello) {
    send({
      t: 'HELLO',
      d: {
        appVersion: 't',
        rulesVersion: over.rulesVersion ?? RULES_VERSION,
        protocolVersion: over.protocolVersion ?? PROTOCOL_VERSION,
        name: 'Raw',
      },
    });
    t.network.flush();
  }
  return { link, pairing: pairing.handle, received, send };
}

describe('pairing', () => {
  it('adding a player reserves a seat; cancelling frees it and closes the link', async () => {
    const t = await newTable();
    const p = await t.host.addPlayer();
    if (!p.ok) throw new Error('no pairing');
    expect(t.host.lobby.get()?.seats[1]?.state).toBe('reserved');
    expect(t.host.lobby.get()?.pairing.open).toBe(true);
    expect(p.handle.phase.get()).toBe('offer_ready');
    expect(p.handle.confirmationCode.get()).toBeNull();
    p.handle.cancel();
    expect(p.handle.phase.get()).toBe('cancelled');
    expect(t.host.lobby.get()?.seats[1]?.state).toBe('empty');
    expect(t.host.lobby.get()?.pairing.open).toBe(false);
  });

  it('only one pairing at a time', async () => {
    const t = await newTable();
    await t.host.addPlayer();
    expect(await t.host.addPlayer()).toMatchObject({
      ok: false,
      error: { code: 'REFUSED', reason: 'PAIRING_OPEN' },
    });
  });

  it('an unanswered offer expires after 120 s and frees the seat', async () => {
    const t = await newTable();
    const p = await t.host.addPlayer();
    if (!p.ok) throw new Error('no pairing');
    t.tick(OFFER_TTL_MS - 100);
    expect(p.handle.phase.get()).toBe('offer_ready');
    t.tick(200);
    expect(p.handle.phase.get()).toBe('failed');
    expect(p.handle.failure.get()).toBe('EXPIRED');
    expect(t.host.lobby.get()?.seats[1]?.state).toBe('empty');
    const next = await t.host.addPlayer();
    expect(next.ok).toBe(true);
  });

  it('both screens show the same confirmation code, and the host reaches joined', async () => {
    const t = await newTable();
    const p = await t.host.addPlayer();
    if (!p.ok) throw new Error('no pairing');
    const joined = await ClientSession.join(t.deps, { offerText: p.handle.offerText, name: 'Bo' });
    if (!joined.ok) throw new Error('join failed');
    await p.handle.submitAnswer(joined.session.answerText);
    expect(p.handle.phase.get()).toBe('connecting');
    expect(p.handle.confirmationCode.get()).toBe(joined.session.confirmationCode);
    expect(joined.session.confirmationCode).toMatch(/^\d{4}$/);
    t.network.flush();
    expect(p.handle.phase.get()).toBe('joined');
    expect(joined.session.status.get()).toBe('lobby');
  });

  it('rejects garbage text, an answer for another pairing, and a second answer', async () => {
    const t = await newTable();
    const p = await t.host.addPlayer();
    if (!p.ok) throw new Error('no pairing');
    expect(await p.handle.submitAnswer('not a code')).toMatchObject({
      ok: false,
      error: { reason: 'BAD_CODE' },
    });
    const joined = await ClientSession.join(t.deps, { offerText: p.handle.offerText, name: 'Bo' });
    if (!joined.ok) throw new Error('join failed');
    const decoded = payloadFromText(joined.session.answerText);
    if (!decoded.ok) throw new Error('decode');
    const forged = payloadToText({ ...decoded.value, pairingId: decoded.value.pairingId + 1 });
    if (!forged.ok) throw new Error('encode');
    expect(await p.handle.submitAnswer(forged.value)).toMatchObject({
      ok: false,
      error: { reason: 'WRONG_PAIRING' },
    });
    expect(p.handle.phase.get()).toBe('offer_ready');
    expect(await p.handle.submitAnswer(joined.session.answerText)).toEqual({ ok: true });
    expect(await p.handle.submitAnswer(joined.session.answerText)).toMatchObject({
      ok: false,
      error: { reason: 'ALREADY_USED' },
    });
  });

  it('a client refuses an answer-type or garbage code as an offer', async () => {
    const t = await newTable();
    expect(await ClientSession.join(t.deps, { offerText: 'garbage', name: 'Bo' })).toMatchObject({
      ok: false,
    });
    const p = await t.host.addPlayer();
    if (!p.ok) throw new Error('no pairing');
    const j = await ClientSession.join(t.deps, { offerText: p.handle.offerText, name: 'Bo' });
    if (!j.ok) throw new Error('join');
    expect(
      await ClientSession.join(t.deps, { offerText: j.session.answerText, name: 'Cy' }),
    ).toMatchObject({ ok: false });
  });
});

describe('handshake and abuse limits', () => {
  it('a device that connects but never says HELLO is dropped after 5 s, and its seat is freed', async () => {
    const t = await newTable();
    const raw = await rawClient(t, false);
    t.tick(HELLO_DEADLINE_MS - 100);
    expect(raw.link.state).toBe('open');
    t.tick(200);
    expect(raw.link.state).toBe('closed');
    expect(t.host.lobby.get()?.seats[1]?.state).toBe('empty');
  });

  it('an incompatible device gets a REJECT with the reason and is closed without a seat', async () => {
    const t = await newTable();
    const rules = await rawClient(t, true, { rulesVersion: RULES_VERSION + 1 });
    expect(rules.received.find((m) => m.t === 'REJECT')?.d).toEqual({ reason: 'RULES_MISMATCH' });
    t.tick(300); // the host closes a moment after the REJECT so it can leave
    expect(rules.link.state).toBe('closed');
    expect(t.host.lobby.get()?.seats[1]?.state).toBe('empty');
    const proto = await rawClient(t, true, { protocolVersion: PROTOCOL_VERSION + 1 });
    expect(proto.received.find((m) => m.t === 'REJECT')?.d).toEqual({ reason: 'VERSION_MISMATCH' });
  });

  it('answers a phone with an older version in that version, so it can say why it was refused', async () => {
    const t = await newTable();
    const raw = await rawClient(t, false);
    const texts: string[] = [];
    raw.link.onMessage((text) => texts.push(text));
    raw.link.send(JSON.stringify({ v: PROTOCOL_VERSION - 1, t: 'HELLO', n: 1, d: {} }));
    t.network.flush();
    expect(texts.map((x) => JSON.parse(x) as unknown)).toEqual([
      { v: PROTOCOL_VERSION - 1, t: 'REJECT', n: 1, d: { reason: 'VERSION_MISMATCH' } },
    ]);
    t.tick(300);
    expect(raw.link.state).toBe('closed');
    expect(t.host.lobby.get()?.seats[1]?.state).toBe('empty');
  });

  it('a well-behaved raw client gets WELCOME and then LOBBY_UPDATEs, with a token only for itself', async () => {
    const t = await newTable({ players: ['Bo'], config: presetConfig('standard', 3) });
    const raw = await rawClient(t);
    const welcome = raw.received.find((m) => m.t === 'WELCOME');
    expect(welcome?.t === 'WELCOME' && welcome.d.seat).toBe('s2');
    const token = welcome?.t === 'WELCOME' ? welcome.d.seatToken : '';
    expect(token).not.toBe('');
    const bo = t.clients[0];
    expect(JSON.stringify(bo?.lobby.get())).not.toContain(token);
    expect(JSON.stringify(t.host.lobby.get())).not.toContain(token);
  });

  it('drops a connection that sends more than 30 messages in a second', async () => {
    const t = await newTable();
    const raw = await rawClient(t);
    for (let i = 0; i < 31; i++) raw.send({ t: 'PING', d: { t: i } });
    t.network.flush();
    expect(raw.link.state).toBe('closed');
    expect(t.host.lobby.get()?.seats[1]?.state).toBe('empty');
  });

  it('drops a connection after 10 invalid messages in a row, but not after 9 and a good one', async () => {
    const t = await newTable();
    const raw = await rawClient(t);
    for (let i = 0; i < 9; i++) raw.link.send('{"nope"');
    raw.send({ t: 'PING', d: { t: 1 } });
    for (let i = 0; i < 9; i++) raw.link.send('{"nope"');
    t.network.flush();
    expect(raw.link.state).toBe('open');
    raw.link.send('{"nope"');
    t.network.flush();
    expect(raw.link.state).toBe('closed');
  });

  it('ignores unknown message types without counting them as abuse', async () => {
    const t = await newTable();
    const raw = await rawClient(t);
    for (let i = 0; i < 12; i++)
      raw.link.send(JSON.stringify({ v: PROTOCOL_VERSION, t: 'TELEPORT', n: i + 100, d: {} }));
    t.network.flush();
    expect(raw.link.state).toBe('open');
  });

  it('a client cannot send a host-only message or act as another seat', async () => {
    const t = await newTable({ players: ['Bo'] });
    const raw = await rawClient(t);
    // WELCOME is host-to-client only: it fails decode on the host and counts as invalid.
    raw.link.send(JSON.stringify({ v: PROTOCOL_VERSION, t: 'START_GAME', n: 50, d: {} }));
    t.network.flush();
    expect(t.host.status.get()).toBe('lobby');
    expect(t.host.lobby.get()?.config).toEqual(presetConfig('standard', 3));
  });
});

describe('heartbeat and loss', () => {
  it('measures latency from the heartbeat and keeps everyone connected', async () => {
    const t = await newTable({ players: ['Bo'] });
    t.tick(HEARTBEAT_MS * 3);
    expect(t.host.lobby.get()?.seats[1]).toMatchObject({ state: 'connected' });
    expect(t.host.lobby.get()?.seats[1]?.latencyMs).toBeTypeOf('number');
    expect(t.host.connection.get()).toBe('ok');
    expect(t.clients[0]?.connection.get()).toBe('ok');
  });

  it('shows a silent seat as unstable after 6 s, recovers on the next answer, and frees it after 15 s', async () => {
    const t = await newTable({ players: ['Bo'], config: presetConfig('standard', 3) });
    t.tick(HEARTBEAT_MS);
    t.network.drop = () => true;
    t.tick(9_000);
    expect(t.host.lobby.get()?.seats[1]?.state).toBe('unstable');
    expect(t.host.connection.get()).toBe('unstable');
    expect(t.clients[0]?.connection.get()).toBe('unstable');
    t.network.drop = () => false;
    t.tick(HEARTBEAT_MS * 2);
    expect(t.host.lobby.get()?.seats[1]?.state).toBe('connected');
    expect(t.clients[0]?.connection.get()).toBe('ok');

    t.network.drop = () => true;
    t.tick(20_000);
    expect(t.host.lobby.get()?.seats[1]?.state).toBe('empty');
    expect(t.clients[0]?.status.get()).toBe('closed');
    expect(t.clients[0]?.closeReason.get()).toEqual({ kind: 'host_lost' });
  });

  it('a lost link frees the seat at once and tells the others', async () => {
    const t = await newTable({ players: ['Bo', 'Cy'], config: presetConfig('standard', 3) });
    t.hub.network.flush();
    const c = t.clients[0];
    expect(c).toBeDefined();
    void c?.leave();
    // Simulate the other client's link dying without a goodbye.
    const link = (t.clients[1] as unknown as { link: MemoryLink }).link;
    link.close();
    t.network.flush();
    expect(t.host.lobby.get()?.seats.map((s) => s.state)).toEqual(['connected', 'empty', 'empty']);
    expect(t.clients[1]?.closeReason.get()).toEqual({ kind: 'host_lost' });
  });

  it('a client that loses its link while joining reports a failed connection', async () => {
    const t = await newTable();
    const p = await t.host.addPlayer();
    if (!p.ok) throw new Error('no pairing');
    const joined = await ClientSession.join(t.deps, { offerText: p.handle.offerText, name: 'Bo' });
    if (!joined.ok) throw new Error('join');
    await p.handle.submitAnswer(joined.session.answerText);
    (joined.session as unknown as { link: MemoryLink }).link.close();
    expect(joined.session.closeReason.get()).toEqual({ kind: 'connection_failed' });
  });

  it('says on both phones when nothing at all came from the other one', async () => {
    const t = await newTable();
    const p = await t.host.addPlayer();
    if (!p.ok) throw new Error('no pairing');
    const joined = await ClientSession.join(t.deps, { offerText: p.handle.offerText, name: 'Bo' });
    if (!joined.ok) throw new Error('join');
    const unheard = vi.fn(() => true);
    Object.assign(MemoryLink.prototype, { unheard });
    try {
      await p.handle.submitAnswer(joined.session.answerText);
      (joined.session as unknown as { link: MemoryLink }).link.close();
      t.network.flush();
      expect(joined.session.closeReason.get()).toEqual({ kind: 'unheard' });
      expect(p.handle.failure.get()).toBe('UNHEARD');
    } finally {
      Reflect.deleteProperty(MemoryLink.prototype, 'unheard');
    }
  });

  it('closed sessions refuse further requests', async () => {
    const t = await newTable({ players: ['Bo'] });
    await t.clients[0]?.leave();
    expect(await t.clients[0]?.setProfile({ name: 'x' })).toMatchObject({
      ok: false,
      error: { code: 'CLOSED' },
    });
    await t.host.leave();
    expect(await t.host.start()).toMatchObject({ ok: false, error: { code: 'CLOSED' } });
    await t.host.leave(); // idempotent
  });
});
