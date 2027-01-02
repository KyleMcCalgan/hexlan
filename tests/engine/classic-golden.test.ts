/**
 * The Classic game must not change. These recorded games must replay to the same states, events, views,
 * scores and refusals. Fixtures are never re-recorded to make a failing test pass: a difference means
 * that Classic has changed.
 *
 * `RECORD_GOLDEN=1` writes the fixtures (for a new scenario); without it they are only checked.
 */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { format } from 'prettier';
import { beforeAll, describe, expect, it } from 'vitest';
import { DEV_CARD_TYPES, createGame, parseGameConfig } from '../../src/engine';
import {
  SCENARIOS,
  check,
  configOf,
  inPieces,
  keysOf,
  record,
  type Checked,
  type Fixture,
} from '../kit/classic-golden';

const DIR = new URL('../fixtures/classic-golden/', import.meta.url);
const fileOf = (name: string) => new URL(`${name}.json`, DIR);
const load = (name: string) => JSON.parse(readFileSync(fileOf(name), 'utf8')) as Fixture;

const replayed = new Map<string, Checked>();
function replayOf(name: string): Checked {
  const got = replayed.get(name) ?? check(load(name));
  replayed.set(name, got);
  return got;
}

describe('recorded Classic games', () => {
  beforeAll(async () => {
    if (process.env.RECORD_GOLDEN !== '1') return;
    mkdirSync(DIR, { recursive: true });
    for (const scenario of SCENARIOS) {
      // As `prettier --check` wants it, which the whole of tests/ has to pass.
      const text = JSON.stringify(record(scenario), null, 2);
      writeFileSync(fileOf(scenario.name), await format(text, { parser: 'json', printWidth: 100 }));
    }
  }, 600_000);

  it('has a fixture for every game and no other', () => {
    expect(readdirSync(DIR).sort()).toEqual(SCENARIOS.map((s) => `${s.name}.json`).sort());
    expect(SCENARIOS.length).toBeGreaterThanOrEqual(14);
  });

  describe.each(SCENARIOS)('$name', (scenario) => {
    it('has the same rules and the same keys in its first state', () => {
      const fixture = load(scenario.name);
      expect(configOf(scenario)).toEqual(fixture.config);
      expect(parseGameConfig(fixture.config)).toEqual({ ok: true, config: fixture.config });
      const state = createGame(fixture.config, fixture.seed, fixture.players);
      expect(keysOf(state)).toEqual(fixture.keys);
    });

    it('replays to identical results', () => {
      expect(replayOf(scenario.name).difference).toBeNull();
    });
  });

  it('covers what it says it covers', () => {
    const games = SCENARIOS.map((s) => ({ fixture: load(s.name), ...replayOf(s.name) }));
    const configs = games.map((g) => g.fixture.config);
    const events = games.flatMap((g) => g.events);
    const moves = games.flatMap((g) => g.moves);
    const some = (what: string, found: boolean) => {
      expect(found, what).toBe(true);
    };

    for (const g of games) {
      expect(g.difference).toBeNull();
      some(`${g.fixture.name} is won`, g.events.at(-1)?.type === 'GAME_WON');
      expect(g.fixture.refused.length, g.fixture.name).toBeGreaterThanOrEqual(25);
    }
    expect(new Set(configs.map((c) => c.playerCount))).toEqual(new Set([2, 3, 4]));
    expect(new Set(configs.map((c) => c.board.layout))).toEqual(
      new Set(['random', 'beginner', 'custom']),
    );
    some(
      'the twoPlayer preset',
      games.some((g) => g.fixture.name === 'two-player-preset'),
    );
    some(
      'land in two pieces',
      configs.some((c) => c.board.map !== undefined && inPieces(c.board.map.tiles)),
    );
    some(
      'fog by rule',
      configs.some((c) => c.board.fog !== undefined),
    );
    some(
      'fog on single tiles',
      configs.some((c) => c.board.map?.fogged !== undefined && c.board.fog === undefined),
    );
    some(
      'terrain apart',
      configs.some((c) => c.board.terrainApart === true),
    );
    some(
      'friendly robber',
      configs.some((c) => c.friendlyRobber),
    );
    some(
      'fixed hand',
      configs.some((c) => c.startingMode === 'fixedHand'),
    );
    some(
      'bank only',
      configs.some((c) => c.tradeMode === 'bankOnly'),
    );
    some(
      'own supplies',
      configs.some((c) => c.supplies.bank !== 19 && c.supplies.deck !== 25),
    );
    some(
      'own harbour rates',
      configs.some((c) => c.portRates.generic !== 3),
    );

    for (const type of ['BANK_TRADE', 'CONFIRM_TRADE', 'CANCEL_TRADE', 'DISCARD', 'STEAL_FROM']) {
      some(
        type,
        moves.some((m) => m.action.type === type),
      );
    }
    for (const accept of [true, false]) {
      some(
        accept ? 'a trade accepted' : 'a trade declined',
        events.some((e) => e.type === 'TRADE_RESPONDED' && e.accept === accept),
      );
    }
    some(
      'a trade between players',
      events.some((e) => e.type === 'TRADE_COMPLETED'),
    );
    // A point card is never played: it has to have counted for somebody.
    for (const card of DEV_CARD_TYPES) {
      some(
        card,
        events.some((e) =>
          card === 'victory_point'
            ? e.type === 'GAME_WON' && Object.values(e.hiddenVp).some((n) => n > 0)
            : e.type === 'DEV_CARD_PLAYED' && e.card === card,
        ),
      );
    }
    for (const award of ['longestRoad', 'largestArmy']) {
      some(
        `${award} changes hands`,
        events.some(
          (e) =>
            e.type === 'AWARD_CHANGED' && e.award === award && e.from !== null && e.to !== null,
        ),
      );
    }
    some(
      'tiles found in fog',
      events.some((e) => e.type === 'TILES_FOUND'),
    );
    const reasons = new Set(games.flatMap((g) => g.fixture.refused.map((l) => l.split(' ')[2])));
    some('refused by the friendly robber', reasons.has('FRIENDLY_ROBBER'));
    expect(reasons.size).toBeGreaterThanOrEqual(22);
  });
});
