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
    expect(session.confirmationCode).toMatch(/^\d{2}$/);

    await pairing.handle.submitAnswer(session.answerText);
    network.flush();
    expect(pairing.handle.confirmationCode.get()).toBe(session.confirmationCode);

    useSessionStore.getState().discard();
    expect(useSessionStore.getState().session).toBeNull();
    expect(session.status.get()).toBe('closed');
  });
});
