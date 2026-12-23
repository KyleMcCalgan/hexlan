import type { GameConfig, SecretId } from '../engine';
import { MemoryLinkHub, MemoryNetwork } from '../transport';
import { ClientSession } from './client-session';
import type { SessionDeps } from './deps';
import { HostSession, type HostSessionOptions } from './host-session';

/**
 * An in-process table for tests and bots: a HostSession and N ClientSessions connected through the
 * in-memory network, using exactly the code paths of a real game. It is NOT a game mode (D-051);
 * there is no user-facing hot-seat.
 */
export interface LocalTable {
  network: MemoryNetwork;
  hub: MemoryLinkHub;
  host: HostSession;
  clients: ClientSession[];
}

export interface LocalTableOptions {
  /** Builds the deps; `createLink` must come from the given hub. */
  makeDeps(hub: MemoryLinkHub): SessionDeps;
  hostName?: string;
  config?: GameConfig;
  /** Names of the remote players to add and join. */
  players?: string[];
  /** The players' own ids: the host's first, then one per remote player. */
  playerIds?: SecretId[];
  saves?: HostSessionOptions['saves'];
}

/** Creates the table and joins every named player, flushing the network after each step. */
export async function createLocalTable(options: LocalTableOptions): Promise<LocalTable> {
  const network = new MemoryNetwork();
  const hub = new MemoryLinkHub(network);
  const deps = options.makeDeps(hub);
  const created = HostSession.create(deps, {
    hostName: options.hostName ?? 'Host',
    ...(options.playerIds?.[0] === undefined ? {} : { playerId: options.playerIds[0] }),
    ...(options.config === undefined ? {} : { config: options.config }),
    ...(options.saves === undefined ? {} : { saves: options.saves }),
  });
  if (!created.ok) throw new Error(`host failed: ${created.error.code}`);
  const host = created.session;
  const clients: ClientSession[] = [];
  for (const [i, name] of (options.players ?? []).entries()) {
    const playerId = options.playerIds?.[i + 1];
    const pairing = await host.addPlayer();
    if (!pairing.ok) throw new Error(`addPlayer failed: ${JSON.stringify(pairing.error)}`);
    const joined = await ClientSession.join(deps, {
      offerText: pairing.handle.offerText,
      name,
      ...(playerId === undefined ? {} : { playerId }),
    });
    if (!joined.ok) throw new Error(`join failed: ${JSON.stringify(joined.error)}`);
    const submitted = await pairing.handle.submitAnswer(joined.session.answerText);
    if (!submitted.ok) throw new Error(`answer failed: ${JSON.stringify(submitted.error)}`);
    network.flush();
    clients.push(joined.session);
  }
  return { network, hub, host, clients };
}
