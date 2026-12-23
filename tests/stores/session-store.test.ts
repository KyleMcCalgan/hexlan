import { beforeEach, describe, expect, it } from 'vitest';
import { MemoryLinkHub, MemoryNetwork } from '../../src/transport';
import { HostSession } from '../../src/session';
import { SessionClock, makeDepsFactory } from '../kit/session-kit';
import { useSessionStore } from '../../src/stores/session-store';

function setup() {
  const clock = new SessionClock();
  const network = new MemoryNetwork();
  const hub = new MemoryLinkHub(network);
  const deps = makeDepsFactory(clock)(hub);
  return { deps, network, clock };
}

describe('session store', () => {
  beforeEach(() => {
    useSessionStore.setState({ deps: null, session: null, playerName: '' });
  });

  it('refuses to create or join before the app supplied its dependencies', async () => {
    const created = useSessionStore.getState().createHost('Ana');
    expect(created.ok).toBe(false);
    const joined = await useSessionStore.getState().join('x', 'Ben');
    expect(joined.ok).toBe(false);
    expect(useSessionStore.getState().session).toBeNull();
  });

  it('creates a host session in seat s0 and remembers the name', () => {
    const { deps } = setup();
    useSessionStore.getState().setDeps(deps);
    expect(useSessionStore.getState().createHost('Ana').ok).toBe(true);
    const { session, playerName } = useSessionStore.getState();
    expect(session?.role).toBe('host');
    expect(session?.mySeat.get()).toBe('s0');
    expect(playerName).toBe('Ana');
  });

  it('keeps no session when the offer text is not a code', async () => {
    const { deps } = setup();
    useSessionStore.getState().setDeps(deps);
    const result = await useSessionStore.getState().join('not a code', 'Ben');
    expect(result.ok).toBe(false);
    expect(useSessionStore.getState().session).toBeNull();
  });

  it('joins from a host offer, exposes the answer, and discard closes the session', async () => {
    const { deps, network } = setup();
    const host = HostSession.create(deps, { hostName: 'Ana' });
    if (!host.ok) throw new Error('no host');
    const pairing = await host.session.addPlayer();
    if (!pairing.ok) throw new Error('no pairing');

    useSessionStore.getState().setDeps(deps);
    const result = await useSessionStore.getState().join(pairing.handle.offerText, 'Ben');
    expect(result.ok).toBe(true);
    const session = useSessionStore.getState().session;
    expect(session?.role).toBe('client');
    if (session?.role !== 'client') throw new Error('not a client');
    expect(session.answerText.length).toBeGreaterThan(10);
    expect(session.confirmationCode).toMatch(/^\d{4}$/);

    await pairing.handle.submitAnswer(session.answerText);
    network.flush();
    expect(pairing.handle.confirmationCode.get()).toBe(session.confirmationCode);

    useSessionStore.getState().discard();
    expect(useSessionStore.getState().session).toBeNull();
    expect(session.status.get()).toBe('closed');
  });
});

describe('rejoin record', () => {
  it('is kept when the host is lost mid-game and used to take the seat back', async () => {
    const { presetConfig } = await import('../../src/engine');
    const { newTable } = await import('../kit/session-kit');
    const t = await newTable({ config: presetConfig('standard', 2) });
    useSessionStore.setState({ deps: t.deps, session: null, playerName: '', rejoin: null });

    // Join through the store, like the join screen does.
    const first = await t.host.addPlayer();
    if (!first.ok) throw new Error('no offer');
    expect(await useSessionStore.getState().join(first.handle.offerText, 'Bo')).toEqual({
      ok: true,
    });
    const client = useSessionStore.getState().session;
    if (client?.role !== 'client') throw new Error('not a client');
    await first.handle.submitAnswer(client.answerText);
    t.network.flush();
    expect(useSessionStore.getState().rejoin).toBeNull(); // still in the lobby

    await client.setReady(true);
    t.network.flush();
    await t.host.setReady(true);
    expect(await t.host.start()).toEqual({ ok: true });
    t.network.flush();
    const saved = useSessionStore.getState().rejoin;
    expect(saved).toMatchObject({ seat: 's1' });

    // The connection dies (not a deliberate leave): the record stays.
    (client as unknown as { link: { close(): void } }).link.close();
    t.network.flush();
    expect(client.status.get()).toBe('closed');
    expect(useSessionStore.getState().rejoin).toEqual(saved);
    expect(t.host.status.get()).toBe('paused');

    // Rejoining through the store presents the stored token and gets the seat back.
    useSessionStore.getState().discard();
    const again = await t.host.reconnectSeat('s1');
    if (!again.ok) throw new Error('no rejoin offer');
    expect(
      await useSessionStore.getState().join(again.handle.offerText, 'Bo', { rejoin: true }),
    ).toEqual({ ok: true });
    const back = useSessionStore.getState().session;
    if (back?.role !== 'client') throw new Error('not a client');
    await again.handle.submitAnswer(back.answerText);
    t.network.flush();
    expect(back.mySeat.get()).toBe('s1');
    expect(back.status.get()).toBe('playing');
    expect(t.host.status.get()).toBe('playing');
  });

  it('stays when the player leaves on purpose, or the host closes: the game has no result yet', async () => {
    const { presetConfig } = await import('../../src/engine');
    const { newTable } = await import('../kit/session-kit');
    const t = await newTable({ config: presetConfig('standard', 2) });
    useSessionStore.setState({ deps: t.deps, session: null, playerName: '', rejoin: null });
    const first = await t.host.addPlayer();
    if (!first.ok) throw new Error('no offer');
    await useSessionStore.getState().join(first.handle.offerText, 'Bo');
    const client = useSessionStore.getState().session;
    if (client?.role !== 'client') throw new Error('not a client');
    await first.handle.submitAnswer(client.answerText);
    t.network.flush();
    await client.setReady(true);
    t.network.flush();
    await t.host.setReady(true);
    await t.host.start();
    t.network.flush();
    expect(useSessionStore.getState().rejoin).not.toBeNull();
    await client.leave();
    expect(useSessionStore.getState().rejoin).toMatchObject({ seat: 's1', hostName: 'Host' });
  });
});
