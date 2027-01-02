import { describe, expect, it } from 'vitest';
import {
  applyAction,
  applyConfigPatch,
  centredShape,
  freePortPlaces,
  suggestSupplies,
  createGame,
  finishStats,
  hashView,
  liveStats,
  makeRecord,
  presetConfig,
  projectEventFor,
  projectFor,
  recordStats,
  seasConfig,
  splitView,
  startStats,
  type GameConfig,
  type GameEvent,
  type GameState,
} from '../../src/engine';
import { Rng, seedToState } from '../../src/engine/rng';
import { boost, randomMove } from '../../src/engine/testing/bot';
import { players } from '../../src/engine/testing/kit';
import {
  HISTORY_IDS_PER_MESSAGE,
  HISTORY_RECORDS_PER_MESSAGE,
  encode,
  envelope,
} from '../../src/protocol';

/**
 * game-state-synchronisation.md, "Size monitoring": real encoded messages stay well under the 16 KiB
 * wire limit (12 KiB budget), for every seat, through whole random games.
 */
const BUDGET = 12 * 1024;

/** 60 tiles, 30 harbours, the longest texts and the most of everything. */
function bigMapConfig(fog: boolean): GameConfig {
  const tiles: string[] = [];
  for (let r = 0; r < 15; r += 1)
    for (let q = 0; q < 4; q += 1) tiles.push(`h${q * 2 - (r >> 1)},${r}`);
  const ports: string[] = [];
  while (ports.length < 30) {
    const place = freePortPlaces({ tiles, ports })[0];
    if (place === undefined) break;
    ports.push(place);
  }
  const map = {
    id: 'm'.repeat(22),
    name: 'n'.repeat(40),
    author: 'a'.repeat(80),
    tags: Array.from({ length: 8 }, (_, i) => `${i}`.repeat(20)),
    ...centredShape({ tiles, ports }),
    supplies: suggestSupplies(60),
    ...(fog
      ? { fog: { tiles: true, numbers: true }, fogged: centredShape({ tiles, ports }).tiles }
      : {}),
  };
  const r = applyConfigPatch(presetConfig('standard', 4), { board: { map, fog: { tiles: fog } } });
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  return r.config;
}

describe('encoded game messages stay inside the size budget', () => {
  it.each<[string, 2 | 3 | 4, boolean, boolean, boolean?]>([
    ['size-seed-a', 4, false, false],
    ['size-seed-b', 3, false, false],
    ['size-seed-c', 2, false, false],
    ['size-seed-d', 4, true, false],
    // In fog the whole board goes with every update.
    ['size-seed-e', 4, true, true],
    // With the Seas rules.
    ['size-seed-f', 4, false, false, true],
    ['size-seed-g', 2, false, false, true],
  ])('%s with %i players, on the biggest map: %s', (seed, n, big, fog, seas = false) => {
    const config = {
      ...(seas ? seasConfig('shores', n) : big ? bigMapConfig(fog) : presetConfig('standard', n)),
      victoryTarget: big ? 30 : seas ? 14 : 8,
      seatOrderMode: 'random' as const,
    };
    let state: GameState = createGame(config, seed, players(n));
    const rng = new Rng(seedToState(`size-bot-${seed}`));
    let largestState = 0;
    let largestUpdate = 0;
    let lastTurn = -1;
    let counter = 0;
    let stats = startStats(state);
    for (let i = 0; i < 900 && state.turn.phase !== 'GAME_OVER'; i += 1) {
      if (state.turn.phase === 'PRE_ROLL' && state.turn.turnNumber !== lastTurn) {
        lastTurn = state.turn.turnNumber;
        state = boost(state, rng);
      }
      const move = randomMove(state, rng);
      const r = applyAction(state, move.action, move.seat);
      if (!r.ok) continue;
      state = r.state;
      stats = recordStats(stats, state, r.events);
      for (const seat of state.seatOrder) {
        const view = projectFor(state, seat);
        const events: GameEvent[] = r.events.flatMap((e) => projectEventFor(e, seat) ?? []);
        const update = encode(
          envelope(
            {
              t: 'STATE_UPDATE',
              d: {
                version: state.stateVersion,
                dyn: splitView(view).dyn,
                events,
                viewHash: hashView(view),
              },
            },
            (counter += 1),
          ),
        );
        expect(update.ok).toBe(true);
        if (update.ok) largestUpdate = Math.max(largestUpdate, update.value.length);
        if (i % 25 === 0) {
          const full = encode(
            envelope({ t: 'STATE', d: { version: state.stateVersion, view } }, (counter += 1)),
          );
          expect(full.ok).toBe(true);
          if (full.ok) largestState = Math.max(largestState, full.value.length);
        }
      }
    }
    const finished = finishStats(stats, state);
    const durationMs = 5_400_000;
    const seat = { openingMs: 99_999, rollMs: 999_999, playMs: 9_999_999, turns: 99 };
    const times = Object.fromEntries(
      Object.keys(finished.seats).map((s) => [s, { ...seat, longest: { ms: 999_999, turn: 99 } }]),
    );
    const id = 'x'.repeat(22);
    const record = makeRecord({
      gameId: id,
      finishedAt: 1_800_000_000_000,
      durationMs,
      state: { ...state, winner: state.winner ?? 's0' },
      stats: finished,
      playerIds: { s0: id, s1: id, s2: id, s3: id },
    });
    const summary = encode(
      envelope(
        { t: 'GAME_SUMMARY', d: { stats: finished, durationMs, times, record } },
        counter + 1,
      ),
    );
    const live = encode(
      envelope({ t: 'GAME_STATS', d: liveStats(stats, state.turn.turnNumber) }, counter + 1),
    );
    expect(live.ok && live.value.length).toBeLessThan(1024);
    // The exchange of old games: full messages of both kinds must fit too.
    const old = encode(
      envelope(
        {
          t: 'HISTORY_RECORDS',
          d: { records: Array.from({ length: HISTORY_RECORDS_PER_MESSAGE }, () => record) },
        },
        1,
      ),
    );
    expect(old.ok && old.value.length).toBeLessThan(BUDGET);
    const ids = Array.from({ length: HISTORY_IDS_PER_MESSAGE }, () => id);
    const have = encode(envelope({ t: 'HISTORY_HAVE', d: { ids, last: true } }, 1));
    expect(have.ok && have.value.length).toBeLessThan(BUDGET);
    expect(summary.ok && summary.value.length).toBeLessThan(BUDGET);
    expect(largestState).toBeGreaterThan(0);
    expect(largestState).toBeLessThan(BUDGET);
    expect(largestUpdate).toBeLessThan(BUDGET);
    // Recorded for the handoff note: the figures this test saw.
    expect(largestUpdate).toBeLessThan(largestState);
  });
});
