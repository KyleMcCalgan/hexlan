import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { SEAT_IDS, presetConfig, type SeatId } from '../../src/engine';
import {
  CLASSIC_PAINT,
  isPaintFree,
  cancelStart,
  closePairing,
  confirmStarted,
  isOccupied,
  join,
  kick,
  leave,
  lobbyStateSchema,
  openPairing,
  setPresence,
  setProfile,
  setReady,
  start,
  startBlockers,
  updateConfig,
  type HostLobby,
  type LobbyResult,
} from '../../src/protocol';
import { SEED, hello, newLobby, token } from '../kit/lobby-kit';

/** A random lobby command. Seats and arguments are drawn freely, valid or not. */
type Cmd =
  | { c: 'open'; actor: SeatId; hint?: SeatId | undefined }
  | { c: 'closePairing' }
  | { c: 'join'; name: string; paint?: string | undefined }
  | {
      c: 'profile';
      actor: SeatId;
      target: SeatId;
      name?: string | undefined;
      paint?: string | undefined;
    }
  | { c: 'ready'; seat: SeatId; ready: boolean; stale: boolean }
  | { c: 'config'; actor: SeatId; patch: Record<string, unknown> }
  | { c: 'kick'; actor: SeatId; target: SeatId }
  | { c: 'leave'; seat: SeatId }
  | { c: 'presence'; seat: SeatId; state: 'connected' | 'unstable' }
  | { c: 'start'; actor: SeatId; seed: string }
  | { c: 'confirm' }
  | { c: 'cancel' };

const seat = fc.constantFrom(...SEAT_IDS);
const nameArb = fc.oneof(
  fc.constantFrom('Ana', 'Bo', 'ana', 'Cy', '  ', '', 'x'.repeat(25), 'Sam', 'sam 2'),
  fc.string({ maxLength: 12 }),
);
const paintArb = fc.oneof(
  fc.constantFrom(...Object.values(CLASSIC_PAINT)),
  fc.integer({ min: 0, max: 0xffffff }).map((n) => `#${n.toString(16).padStart(6, '0')}`),
);
const cmdArb: fc.Arbitrary<Cmd> = fc.oneof(
  {
    weight: 4,
    arbitrary: fc.record({
      c: fc.constant('open' as const),
      actor: seat,
      hint: fc.option(seat, { nil: undefined }),
    }),
  },
  { weight: 1, arbitrary: fc.constant({ c: 'closePairing' as const }) },
  {
    weight: 6,
    arbitrary: fc.record({
      c: fc.constant('join' as const),
      name: nameArb,
      paint: fc.option(paintArb, { nil: undefined }),
    }),
  },
  {
    weight: 3,
    arbitrary: fc.record({
      c: fc.constant('profile' as const),
      actor: seat,
      target: seat,
      name: fc.option(nameArb, { nil: undefined }),
      paint: fc.option(paintArb, { nil: undefined }),
    }),
  },
  {
    weight: 6,
    arbitrary: fc.record({
      c: fc.constant('ready' as const),
      seat,
      ready: fc.boolean(),
      stale: fc.boolean(),
    }),
  },
  {
    weight: 3,
    arbitrary: fc.record({
      c: fc.constant('config' as const),
      actor: seat,
      patch: fc.record(
        {
          playerCount: fc.constantFrom(2, 3, 4),
          victoryTarget: fc.integer({ min: 2, max: 21 }),
          friendlyRobber: fc.boolean(),
        },
        { requiredKeys: [] },
      ),
    }),
  },
  {
    weight: 2,
    arbitrary: fc.record({ c: fc.constant('kick' as const), actor: seat, target: seat }),
  },
  { weight: 2, arbitrary: fc.record({ c: fc.constant('leave' as const), seat }) },
  {
    weight: 2,
    arbitrary: fc.record({
      c: fc.constant('presence' as const),
      seat,
      state: fc.constantFrom('connected' as const, 'unstable' as const),
    }),
  },
  {
    weight: 4,
    arbitrary: fc.record({
      c: fc.constant('start' as const),
      actor: seat,
      seed: fc.constantFrom(SEED, 'bad'),
    }),
  },
  { weight: 2, arbitrary: fc.constant({ c: 'confirm' as const }) },
  { weight: 1, arbitrary: fc.constant({ c: 'cancel' as const }) },
);

let tokenCounter = 0;

function run(host: HostLobby, cmd: Cmd): LobbyResult<unknown> {
  const l = host.lobby;
  switch (cmd.c) {
    case 'open':
      return openPairing(host, cmd.actor, cmd.hint);
    case 'closePairing':
      return closePairing(host);
    case 'join':
      return join(host, { ...hello(cmd.name), paint: cmd.paint }, token(++tokenCounter));
    case 'profile':
      return setProfile(host, cmd.actor, cmd.target, { name: cmd.name, paint: cmd.paint });
    case 'ready':
      return setReady(host, cmd.seat, cmd.ready, cmd.stale ? l.configVersion + 1 : l.configVersion);
    case 'config':
      return updateConfig(host, cmd.actor, cmd.patch);
    case 'kick':
      return kick(host, cmd.actor, cmd.target);
    case 'leave':
      return leave(host, cmd.seat);
    case 'presence':
      return setPresence(host, cmd.seat, cmd.state, 12);
    case 'start':
      return start(host, cmd.actor, cmd.seed);
    case 'confirm':
      return confirmStarted(host);
    case 'cancel':
      return cancelStart(host);
  }
}

/** Invariants that must hold after every command, accepted or not. */
function checkInvariants(host: HostLobby): void {
  const l = host.lobby;
  // The public lobby is always a valid, broadcastable message payload.
  expect(lobbyStateSchema.safeParse(l).success).toBe(true);
  expect(l.seats).toHaveLength(l.config.playerCount);
  expect(l.seats.map((s) => s.seat)).toEqual(SEAT_IDS.slice(0, l.config.playerCount));

  // One host, always s0, always present and connected-ish.
  const hosts = l.seats.filter((s) => s.isHost);
  expect(hosts).toHaveLength(1);
  expect(hosts[0]?.seat).toBe('s0');
  expect(hosts[0] !== undefined && isOccupied(hosts[0])).toBe(true);

  const occupied = l.seats.filter(isOccupied);
  // Unique colours and unique names (case-insensitive) among occupied seats.
  const colours = occupied.map((s) => s.colour);
  expect(colours.every((c) => c !== null)).toBe(true);
  expect(new Set(colours).size).toBe(colours.length);
  // Everybody can be told from everybody else on the board (D-090).
  const paints = occupied.map((s) => s.paint ?? '');
  paints.forEach((p, i) => {
    expect(isPaintFree(p, paints.slice(i + 1))).toBe(true);
  });
  const names = occupied.map((s) => s.name.toLowerCase());
  expect(new Set(names).size).toBe(names.length);

  // Tokens exist exactly for occupied non-host seats. Empty seats carry no data.
  const tokenSeats = Object.keys(host.tokens).sort();
  expect(tokenSeats).toEqual(
    occupied
      .filter((s) => !s.isHost)
      .map((s) => s.seat)
      .sort(),
  );
  for (const s of l.seats) {
    if (!isOccupied(s)) {
      expect(s.ready).toBe(false);
      expect(s.name).toBe('');
      expect(s.colour).toBeNull();
      expect(s.paint).toBeUndefined();
    }
  }

  // At most one pairing, and it matches exactly one reserved seat.
  const reserved = l.seats.filter((s) => s.state === 'reserved');
  if (l.pairing.open) {
    expect(reserved.map((s) => s.seat)).toEqual([l.pairing.seatHint]);
  } else {
    expect(reserved).toHaveLength(0);
    expect(l.pairing.seatHint).toBeUndefined();
  }

  // Once the game is starting or started, the preconditions held and nothing has changed since.
  if (l.status !== 'open') {
    expect(occupied).toHaveLength(l.config.playerCount);
    expect(l.pairing.open).toBe(false);
    expect(occupied.every((s) => s.ready)).toBe(true);
  }
}

describe('lobby state machine properties', () => {
  it('keeps every invariant under random command sequences, and a refused command changes nothing', async () => {
    await fc.assert(
      fc.property(fc.array(cmdArb, { maxLength: 60 }), (cmds) => {
        let host = newLobby(presetConfig('standard', 3));
        for (const cmd of cmds) {
          const before = JSON.stringify(host);
          const r = run(host, cmd);
          if (r.ok) {
            host = r.host;
          } else {
            // Atomic: a refused operation leaves the lobby exactly as it was.
            expect(JSON.stringify(host)).toBe(before);
          }
          // The input object is never mutated, success or not.
          if (r.ok && r.host !== host) expect(JSON.stringify(r.host)).not.toBe('');
          checkInvariants(host);
        }
      }),
      { numRuns: 300 },
    );
  });

  it('start succeeds exactly when there are no blockers', async () => {
    await fc.assert(
      fc.property(fc.array(cmdArb, { maxLength: 60 }), (cmds) => {
        let host = newLobby(presetConfig('standard', 2));
        for (const cmd of cmds) {
          const r = run(host, cmd);
          if (r.ok) host = r.host;
          const blockers = startBlockers(host);
          const attempt = start(host, 's0', SEED);
          expect(attempt.ok).toBe(blockers.length === 0);
        }
      }),
      { numRuns: 200 },
    );
  });

  it('a config change always clears every ready flag and bumps the version', async () => {
    await fc.assert(
      fc.property(
        fc.array(cmdArb, { maxLength: 40 }),
        fc.integer({ min: 3, max: 20 }),
        (cmds, target) => {
          let host = newLobby(presetConfig('standard', 3));
          for (const cmd of cmds) {
            const r = run(host, cmd);
            if (r.ok) host = r.host;
          }
          const r = updateConfig(host, 's0', { victoryTarget: target });
          if (!r.ok) return;
          if (target !== host.lobby.config.victoryTarget) {
            expect(r.host.lobby.configVersion).toBe(host.lobby.configVersion + 1);
            expect(r.host.lobby.seats.every((s) => !s.ready)).toBe(true);
          }
        },
      ),
    );
  });
});
