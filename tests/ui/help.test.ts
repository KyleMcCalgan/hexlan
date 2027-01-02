import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { COSTS, DEV_CARD_TYPES, TERRAIN_RESOURCE, createGame, deckCounts } from '../../src/engine';
import type { SeatId } from '../../src/engine';
import { topologyOf } from '../../src/engine/board/topology';
import {
  bankRate,
  factsOf,
  legalRobberHexes,
  roadIssue,
  settlementIssue,
  stealVictims,
} from '../../src/engine/placement';
import { pirateVictims, shipIssue } from '../../src/engine/seas/ships';
import { tokensAt } from '../../src/engine/duel/places';
import { longestRoadLength } from '../../src/engine/scoring';
import type { GameState } from '../../src/engine/types';
import { helpEn, type HelpKey } from '../../src/i18n';
import { presetConfig, seasConfig } from '../../src/session';
import { BUILD_BONUS_MS } from '../../src/session/turn-clock';
import { CHAPTERS, chapterNumber } from '../../src/ui/help/chapters';
import { POSITIONS, type Position } from '../../src/ui/help/diagrams';
import { DECK, FACTS, LAND, POINTS } from '../../src/ui/help/facts';
import { inYourGame } from '../../src/ui/help/in-game';
import { h } from '../../src/ui/help/text';

const seat = (n: number) => `s${n - 1}` as SeatId;

const newGame = (friendlyRobber = false) =>
  createGame(
    { ...presetConfig('standard', 3), friendlyRobber },
    'help',
    [1, 2, 3].map((n) => ({ id: seat(n), name: '', colour: `c${n}` as 'c1' })),
  );

/** The position of a picture in the engine. Everybody holds cards, so that anybody can be robbed. */
function stateOf(position: Position): GameState {
  const game = newGame();
  const hexes = Object.entries(position.hexes);
  return {
    ...game,
    board: {
      hexes: Object.fromEntries(hexes.map(([id, [terrain, token]]) => [id, { terrain, token }])),
      harbours: [...(position.harbours ?? [])],
      ...(position.sea === undefined ? {} : { sea: [...position.sea] }),
    },
    ...(position.sea === undefined
      ? {}
      : { config: seasConfig('shores', 3), pirateHex: position.pirate ?? null }),
    robberHex: position.robber ?? 'h0,0',
    pieces: {
      ...(position.ships === undefined
        ? {}
        : {
            ships: Object.fromEntries(
              Object.entries(position.ships).map(([id, n]) => [id, seat(n)]),
            ),
          }),
      roads: Object.fromEntries(
        Object.entries(position.roads ?? {}).map(([id, n]) => [id, seat(n)]),
      ),
      buildings: Object.fromEntries(
        Object.entries(position.buildings ?? {}).map(([id, [n, kind]]) => [
          id,
          { seat: seat(n), kind },
        ]),
      ),
    },
    seats: Object.fromEntries(
      Object.entries(game.seats).map(([id, s]) => [
        id,
        {
          ...s,
          hand: { ...s.hand, ore: 1 },
          remaining: { ...s.remaining, ...(position.sea === undefined ? {} : { ships: 15 }) },
        },
      ]),
    ),
  };
}

describe('the texts of the rulebook', () => {
  const keys = Object.keys(helpEn) as HelpKey[];
  // Filled in where the text is used, not from the facts.
  const LATER = [
    'n',
    'title',
    'any',
    'one',
    'bank',
    'roll',
    'turn',
    'roads',
    'settlements',
    'seasTwo',
  ];

  it('leaves no marker open and no bold print unclosed', () => {
    for (const key of keys) {
      const open = [...h(key).matchAll(/\{(\w+)\}/g)].map((m) => m[1] ?? '');
      expect(
        open.filter((name) => !LATER.includes(name)),
        key,
      ).toEqual([]);
      expect(helpEn[key].split('**').length % 2, key).toBe(1);
      expect(helpEn[key].trim(), key).not.toBe('');
    }
  });

  it('uses every text it has', () => {
    const dir = new URL('../../src/ui/help/', import.meta.url);
    const code = [
      ...readdirSync(dir).map((f) => readFileSync(new URL(f, dir), 'utf8')),
      readFileSync(new URL('../screens/HelpScreen.tsx', dir), 'utf8'),
    ].join('\n');
    const built = [
      // The titles of these two chapters are also quoted elsewhere.
      ...CHAPTERS.filter((id) => id !== 'trade' && id !== 'seasTwo').map((id) => `${id}.title`),
      ...DEV_CARD_TYPES.map((type) => `cards.${type}`),
      'part.start',
      'part.rules',
      'part.seas',
      'part.help',
    ];
    expect(keys.filter((k) => !code.includes(`'${k}'`) && !code.includes(`"${k}"`)).sort()).toEqual(
      built.sort(),
    );
  });
});

describe('the numbers of the rulebook', () => {
  it('are those of the engine', () => {
    expect(DECK).toEqual(deckCounts(FACTS.deck));
    const { board } = newGame();
    const land = Object.values(board.hexes).map((cell) => cell.terrain);
    for (const [terrain, n] of Object.entries(LAND))
      expect(land.filter((x) => x === terrain).length, terrain).toBe(n);
    expect(board.harbours.length).toBe(FACTS.harbours);
    expect(board.harbours.filter((x) => x.kind === 'generic').length).toBe(FACTS.portsAny);
    // The price of a ship is written out in a sentence, as is the number of the chapter for two.
    expect(COSTS.ship).toEqual({ lumber: 1, wool: 1 });
    expect(h('seasTwo.lead')).toContain(`chapter ${String(chapterNumber('two'))},`);
    const shore = {
      board: { ...board, hexes: { 'h0,0': { terrain: 'forest', token: 9 } } },
    } as const;
    const dry = {
      board: { ...board, hexes: { 'h0,0': { terrain: 'desert', token: null } } },
    } as const;
    expect(tokensAt(shore, 'v0,0N')).toBe(FACTS.tokensCoast);
    expect(tokensAt(dry, 'v0,0N')).toBe(FACTS.tokensCoast + FACTS.tokensDesert);
    expect(FACTS.bonus * 1000).toBe(BUILD_BONUS_MS);
    // The price of a development card and the usual fixed hand are written out in two sentences.
    expect(h('cards.lead')).toContain('1 wool, 1 grain and 1 ore');
    expect(presetConfig('quick', 4).fixedHand).toEqual({
      brick: 2,
      lumber: 2,
      wool: 2,
      grain: 2,
      ore: 0,
    });
    expect(presetConfig('twoPlayer', 2).rollSeconds).toBe(FACTS.rollSeconds);
  });

  it('say how long a code is valid', () => {
    const host = readFileSync(
      new URL('../../src/session/host-session.ts', import.meta.url),
      'utf8',
    );
    const ms = /OFFER_TTL_MS = ([\d_]+)/.exec(host)?.[1]?.replaceAll('_', '');
    expect(Number(ms)).toBe(FACTS.codeMinutes * 60_000);
  });

  it('give the points the engine gives', () => {
    const game = newGame();
    const facts = factsOf({
      ...game,
      awards: { ...game.awards, longestRoad: { holder: 's0', length: 5 } },
    });
    expect(facts.vp('s0')).toBe(POINTS.award);
    expect(FACTS.buildingPoints).toBe(13);
  });

  it('describe the Friendly Robber: visible points, and no rule when it would forbid every tile', () => {
    const base = newGame(true);
    const [hex = ''] = Object.keys(base.board.hexes).filter((x) => x !== base.robberHex);
    const corner = topologyOf(base.board).hexVertices[hex]?.[0] ?? '';
    const state: GameState = {
      ...base,
      pieces: { roads: {}, buildings: { [corner]: { seat: 's1', kind: 'settlement' } } },
    };
    const allowed = (points: number, by: SeatId = 's0') =>
      legalRobberHexes({ ...factsOf(state), vp: () => points }, by).includes(hex);
    expect(allowed(FACTS.friendly)).toBe(false);
    expect(allowed(FACTS.friendly + 1)).toBe(true);
    expect(allowed(FACTS.friendly, 's1')).toBe(true);
  });
});

describe('the pictures of the rulebook', () => {
  it('only have places that exist, and settlements that may stand there', () => {
    for (const [name, position] of Object.entries<Position>(POSITIONS)) {
      const state = stateOf(position);
      const t = topologyOf(state.board);
      for (const id of [
        ...Object.keys(position.roads ?? {}),
        ...Object.keys(position.buildings ?? {}),
        ...(position.harbours ?? []).map((x) => x.edge),
        ...(position.yes ?? []),
        ...(position.no ?? []),
        ...(position.count ?? []),
      ])
        expect(
          t.edgeVertices[id] !== undefined || t.vertexHexes[id] !== undefined,
          `${name} ${id}`,
        ).toBe(true);
      const taken = Object.keys(position.buildings ?? {});
      for (const v of taken)
        expect(
          (t.vertexNeighbours[v] ?? []).filter((n) => taken.includes(n)),
          `${name} ${v}`,
        ).toEqual([]);
    }
  });

  it('show the first cards the engine would give', () => {
    const { board } = stateOf(POSITIONS.setup);
    const [corner = ''] = Object.keys(POSITIONS.setup.buildings);
    const cards = (topologyOf(board).vertexHexes[corner] ?? []).map(
      (hex) => TERRAIN_RESOURCE[board.hexes[hex]?.terrain ?? 'desert'],
    );
    expect(cards.sort()).toEqual(['brick', 'grain', 'lumber']);
  });

  it('mark the right corners for the distance rule', () => {
    const { yes, no } = POSITIONS.distance;
    const state = stateOf(POSITIONS.distance);
    for (const v of yes) expect(settlementIssue(state, 's0', v, false)).toBeNull();
    for (const v of no) expect(settlementIssue(state, 's0', v, false)).toBe('DISTANCE_RULE');
  });

  it('mark the right edges behind a settlement of somebody else', () => {
    const { yes, no } = POSITIONS.blocked;
    const state = stateOf(POSITIONS.blocked);
    for (const e of yes) expect(roadIssue(state, 's0', e, null)).toBeNull();
    for (const e of no) expect(roadIssue(state, 's0', e, null)).toBe('NOT_CONNECTED');
  });

  it('count roads as the engine does', () => {
    for (const position of [POSITIONS.longest, POSITIONS.cut])
      expect(longestRoadLength(stateOf(position), 's0')).toBe(position.count.length);
  });

  it('mark the corners that use a harbour', () => {
    const state = stateOf(POSITIONS.harbour);
    for (const v of Object.keys(topologyOf(state.board).vertexHexes)) {
      const built: GameState = {
        ...state,
        pieces: { roads: {}, buildings: { [v]: { seat: 's0', kind: 'settlement' } } },
      };
      const better = bankRate(built, 's0', 'ore') === FACTS.portAny;
      expect(better, v).toBe((POSITIONS.harbour.yes as readonly string[]).includes(v));
    }
  });

  it('mark the right places for ships', () => {
    const state = factsOf(stateOf(POSITIONS.ships));
    for (const e of POSITIONS.ships.yes) expect(shipIssue(state, 's0', e)).toBeNull();
    for (const e of POSITIONS.ships.no) expect(shipIssue(state, 's0', e)).toBe('INVALID_LOCATION');
  });

  it('show what the pirate closes and whom it robs', () => {
    const state = factsOf(stateOf(POSITIONS.pirate));
    for (const e of POSITIONS.pirate.yes) expect(shipIssue(state, 's1', e)).toBeNull();
    for (const e of POSITIONS.pirate.no) expect(shipIssue(state, 's1', e)).toBe('PIRATE_NEAR');
    expect(pirateVictims(state, POSITIONS.pirate.pirate, 's0')).toEqual(['s1']);
  });

  it('show two players who can be robbed', () => {
    expect(stealVictims(stateOf(POSITIONS.robber), 'h0,0', 's0')).toEqual(
      expect.arrayContaining(['s1', 's2']),
    );
  });
});

describe('what the rulebook says about the game that is played', () => {
  it('follows the options of the host', () => {
    const two = presetConfig('twoPlayer', 2);
    expect(inYourGame('winning', two)).toEqual(['15 points to win']);
    expect(inYourGame('robber', two)).toEqual([
      '9 cards are safe on a 7',
      'The Friendly Robber is on',
    ]);
    expect(inYourGame('robber', presetConfig('standard', 4))).toEqual([
      '7 cards are safe on a 7',
      'The Friendly Robber is off',
    ]);
    expect(inYourGame('two', presetConfig('standard', 4))).toEqual([]);
    expect(inYourGame('ships', two)).toEqual(['Seas is not used in this game']);
    const seas = seasConfig('shores', 2);
    expect(inYourGame('winning', seas)).toEqual(['14 points to win']);
    expect(inYourGame('building', seas)).toContain('15 ships for each player');
    expect(inYourGame('two', seas)).toEqual([
      'This is a game of Seas, with the rules of the chapter "Seas for two"',
    ]);
    expect(inYourGame('trade', { ...two, tradeMode: 'bankOnly' })).toEqual([
      'Harbours 3:1 and 2:1, bank 4:1',
      'No trading between players',
    ]);
  });
});
