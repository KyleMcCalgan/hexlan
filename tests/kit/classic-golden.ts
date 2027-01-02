/**
 * Recorded Classic games: how they are made and how they are checked. A recording holds the moves of a
 * whole game and a hash of everything the engine gave back. Fixtures are never re-recorded to make a
 * failing test pass: a difference means that Classic has changed.
 */
import {
  RESOURCES,
  TERRAIN_RESOURCE,
  applyAction,
  applyConfigPatch,
  bankRate,
  canPay,
  centredShape,
  COSTS,
  createGame,
  freePortPlaces,
  hashState,
  hashView,
  legalCityVertices,
  legalRoadEdges,
  legalRobberHexes,
  legalSettlementVertices,
  presetConfig,
  projectEventFor,
  projectFor,
  topology,
  topologyOf,
  type Action,
  type GameConfig,
  type GameConfigPatch,
  type GameEvent,
  type GameMap,
  type GameState,
  type PresetId,
  type RejectReason,
  type Resource,
  type SeatId,
  type SeatSetup,
} from '../../src/engine';
import { Rng, seedToState } from '../../src/engine/rng';
import { randomMove, type Move } from '../../src/engine/testing/bot';

// --- the fixture --------------------------------------------------------------------------------

/**
 * One move, one refused attempt and one look at the views are each one string, so that the files stay
 * small and still pass `prettier --check`.
 */
export interface Fixture {
  name: string;
  config: GameConfig;
  seed: string;
  players: SeatSetup[];
  /** Every key of the first state, however deep. */
  keys: string[];
  /** Hash of the first state. */
  start: string;
  /** `seat stateHash eventsHash action` */
  moves: string[];
  /** `movesBefore seat=hash ...`, every tenth move and at the end. */
  views: string[];
  /** `movesBefore seat reason action` */
  refused: string[];
  winner: SeatId;
  scores: Partial<Record<SeatId, number>>;
}

// --- the games ----------------------------------------------------------------------------------

interface Scenario {
  name: string;
  preset: PresetId;
  players: 2 | 3 | 4;
  patch?: GameConfigPatch;
  seed?: string;
}

/** Hexes drawn as text: one row a line, `#` for land, shifted half a tile on every odd line. */
function land(...rows: string[]): string[] {
  return rows.flatMap((row, r) =>
    Array.from(row).flatMap((c, i) => (c === '#' ? [`h${i - Math.floor(r / 2)},${r}`] : [])),
  );
}

function drawnMap(id: string, tiles: string[], ports: number): GameMap {
  const chosen: string[] = [];
  for (let n = 0; n < ports; n += 1) {
    const free = freePortPlaces({ tiles, ports: chosen });
    const next = free[(n * 5) % Math.max(1, free.length)];
    if (next !== undefined) chosen.push(next);
  }
  return {
    id: id.repeat(22),
    name: `Map ${id}`,
    author: 'Ana',
    tags: [],
    ...centredShape({ tiles, ports: chosen }),
  };
}

const ISLANDS = drawnMap(
  'a',
  land('###...###', '###...##', '...##....', '##.##.###', '##....###'),
  9,
);
const LAKE = drawnMap('b', land('.####.', '######', '##..###', '######', '.####.'), 8);
const TWO_ISLANDS = drawnMap('c', land('###..###', '###..###', '###..###', '##....##'), 7);
const foggedMap = drawnMap('d', land('.####.', '#####', '######', '#####', '.####.'), 7);
const FOGGED: GameMap = {
  ...foggedMap,
  fogged: foggedMap.tiles.filter((_, i) => i % 3 === 0),
  fog: { tiles: true, numbers: true },
};

const OWN_SUPPLIES = { bank: 24, roads: 20, settlements: 7, cities: 6, deck: 40 };

export const SCENARIOS: readonly Scenario[] = [
  { name: 'standard-4p', preset: 'standard', players: 4 },
  { name: 'standard-3p', preset: 'standard', players: 3 },
  { name: 'standard-2p', preset: 'standard', players: 2 },
  { name: 'two-player-preset', preset: 'twoPlayer', players: 2 },
  { name: 'beginner-4p', preset: 'beginner', players: 4 },
  {
    name: 'map-islands-3p',
    preset: 'standard',
    players: 3,
    patch: { board: { map: ISLANDS }, friendlyRobber: true },
  },
  {
    name: 'map-lake-supplies-4p',
    preset: 'standard',
    players: 4,
    patch: {
      board: { map: LAKE },
      supplies: OWN_SUPPLIES,
      victoryTarget: 12,
      portRates: { generic: 2, specific: 1 },
    },
  },
  {
    name: 'fog-rule-3p',
    preset: 'standard',
    players: 3,
    patch: { board: { fog: { tiles: true, numbers: true } } },
  },
  {
    name: 'fog-tiles-map-2p',
    preset: 'twoPlayer',
    players: 2,
    patch: { board: { map: FOGGED }, victoryTarget: 11 },
  },
  {
    name: 'terrain-apart-4p',
    preset: 'standard',
    players: 4,
    patch: { board: { terrainApart: true }, friendlyRobber: true },
  },
  {
    name: 'terrain-apart-islands-2p',
    preset: 'standard',
    players: 2,
    patch: { board: { map: TWO_ISLANDS, terrainApart: true }, victoryTarget: 9 },
  },
  { name: 'fixed-hand-quick-3p', preset: 'quick', players: 3 },
  {
    name: 'busy-ports-own-supplies-4p',
    preset: 'busyPorts',
    players: 4,
    patch: { supplies: { bank: 30, deck: 30, roads: 18 } },
  },
  {
    name: 'bank-only-4p',
    preset: 'standard',
    players: 4,
    patch: { tradeMode: 'bankOnly', seatOrderMode: 'lobby', discardLimit: 6 },
  },
  {
    name: 'small-awards-long-3p',
    preset: 'long',
    players: 3,
    patch: { longestRoadMin: 3, largestArmyMin: 2, supplies: { deck: 45 } },
  },
  {
    name: 'busy-ports-2p',
    preset: 'busyPorts',
    players: 2,
    patch: { startingMode: 'fixedHand', fixedHand: { brick: 3, lumber: 3, wool: 1, grain: 1 } },
  },
];

export function configOf(scenario: Scenario): GameConfig {
  const base = presetConfig(scenario.preset, scenario.players);
  const result = applyConfigPatch(base, scenario.patch ?? {});
  if (!result.ok) throw new Error(`${scenario.name}: ${JSON.stringify(result.issues)}`);
  return result.config;
}

function playersOf(count: number): SeatSetup[] {
  return (['Ana', 'Ben', 'Cat', 'Dan'] as const).slice(0, count).map((name, i) => ({
    id: `s${i}` as SeatId,
    name,
    colour: (['c1', 'c2', 'c3', 'c4'] as const)[i] ?? 'c1',
  }));
}

// --- hashes -------------------------------------------------------------------------------------

const viewersOf = (state: GameState): (SeatId | 'public')[] => [...state.seatOrder, 'public'];

/** The events of a move as the engine gave them and as every seat may see them. */
function hashEvents(state: GameState, events: readonly GameEvent[]): string {
  return hashState({
    all: events,
    seen: viewersOf(state).map((v) => events.map((e) => projectEventFor(e, v))),
  });
}

const hashViews = (state: GameState): string =>
  viewersOf(state)
    .map((v) => `${v}=${hashView(projectFor(state, v))}`)
    .join(' ');

export function keysOf(value: unknown): string[] {
  const out = new Set<string>();
  const walk = (v: unknown, path: string): void => {
    if (Array.isArray(v)) for (const item of v) walk(item, `${path}[]`);
    else if (typeof v === 'object' && v !== null) {
      for (const [k, item] of Object.entries(v)) {
        out.add(`${path}.${k}`);
        walk(item, `${path}.${k}`);
      }
    }
  };
  walk(JSON.parse(JSON.stringify(value)), '');
  return [...out].sort();
}

// --- recording ----------------------------------------------------------------------------------

const MAX_TRIES = 4_000;
const REFUSED_PER_GAME = 30;

const pips = (token: number | null): number => (token === null ? 0 : 6 - Math.abs(7 - token));

const one = <T>(rng: Rng, items: readonly T[]): T | undefined => items[rng.int(items.length)];

const chance = (rng: Rng, percent: number): boolean => rng.int(100) < percent;

/** The highest by `score`, ties and near ties broken by chance. */
function best<T>(rng: Rng, items: readonly T[], score: (item: T) => number): T | undefined {
  return rng
    .shuffle(items)
    .map((item) => ({ item, at: score(item) + rng.int(4) }))
    .sort((a, b) => b.at - a.at)[0]?.item;
}

function worth(state: GameState, vertex: string): number {
  return (topologyOf(state.board).vertexHexes[vertex] ?? []).reduce((sum, h) => {
    const cell = state.board.hexes[h];
    return (
      sum + (TERRAIN_RESOURCE[cell?.terrain ?? 'desert'] === null ? 0 : pips(cell?.token ?? null))
    );
  }, 0);
}

/**
 * A player that gets a game finished: it builds when it can, trades towards what it misses and otherwise
 * ends its turn. It returns moves to try, the first that the engine takes is played.
 */
function wishes(state: GameState, rng: Rng): Move[] {
  const t = state.turn;
  const seat = t.activeSeat;
  const me = state.seats[seat];
  if (me === undefined) throw new Error('no seat');
  const mine = (action: Action): Move => ({ seat, action });

  if (t.phase === 'SETUP' && t.setupStep?.expecting === 'settlement') {
    const vertex = best(rng, legalSettlementVertices(state, seat, true), (v) => worth(state, v));
    return vertex === undefined ? [] : [mine({ type: 'SETUP_PLACE_SETTLEMENT', vertex })];
  }
  if (t.phase === 'ROBBER_MOVE') {
    const beside = (hex: string) =>
      new Set(
        (topologyOf(state.board).hexVertices[hex] ?? []).flatMap((v) => {
          const owner = state.pieces.buildings[v]?.seat;
          return owner === undefined || owner === seat ? [] : [owner];
        }),
      ).size;
    const hex = best(rng, legalRobberHexes(state, seat), (h) => 5 * beside(h));
    return hex === undefined ? [] : [mine({ type: 'MOVE_ROBBER', hex })];
  }
  if (t.phase === 'PRE_ROLL') {
    return [
      ...(chance(rng, 45) ? [mine({ type: 'PLAY_KNIGHT' })] : []),
      mine({ type: 'ROLL_DICE' }),
    ];
  }
  if (t.phase !== 'MAIN') return [randomMove(state, rng)];

  const out: Move[] = [];
  const trade = state.pendingTrade;
  if (trade !== null && chance(rng, 75)) {
    const open = trade.to.find((s) => trade.responses[s] === undefined);
    const partner = trade.to.find((s) => trade.responses[s] === 'accept');
    if (open !== undefined) {
      const able = canPay(state.seats[open]?.hand ?? me.hand, trade.want);
      const accept = able && chance(rng, 70);
      out.push({ seat: open, action: { type: 'RESPOND_TRADE', tradeId: trade.id, accept } });
    } else if (partner !== undefined) {
      out.push(mine({ type: 'CONFIRM_TRADE', tradeId: trade.id, with: partner }));
    } else if (chance(rng, 50)) out.push(mine({ type: 'CANCEL_TRADE', tradeId: trade.id }));
  }

  const resource = () => one(rng, RESOURCES) ?? 'brick';
  const roads = legalRoadEdges(state, seat);
  const road = one(rng, roads);
  if (t.freeRoadsLeft > 0 && road !== undefined) return [mine({ type: 'BUILD_ROAD', edge: road })];

  const cards: Action[] = [
    { type: 'PLAY_KNIGHT' },
    { type: 'PLAY_ROAD_BUILDING' },
    { type: 'PLAY_MONOPOLY', resource: resource() },
    { type: 'PLAY_YEAR_OF_PLENTY', take: [resource(), resource()] },
  ];
  if (chance(rng, 55)) out.push(...rng.shuffle(cards).map(mine));

  const city = best(rng, legalCityVertices(state, seat), (v) => worth(state, v));
  if (city !== undefined) out.push(mine({ type: 'BUILD_CITY', vertex: city }));
  const spots = legalSettlementVertices(state, seat, false);
  const spot = best(rng, spots, (v) => worth(state, v));
  if (spot !== undefined) out.push(mine({ type: 'BUILD_SETTLEMENT', vertex: spot }));
  if (chance(rng, spot === undefined ? 45 : 15)) out.push(mine({ type: 'BUY_DEV_CARD' }));
  const plenty = me.hand.brick > 2 && me.hand.lumber > 2;
  if (road !== undefined && (plenty || chance(rng, spots.length === 0 ? 65 : 8)))
    out.push(mine({ type: 'BUILD_ROAD', edge: road }));

  if (trade === null && chance(rng, 7)) {
    const give = one(
      rng,
      RESOURCES.filter((r) => me.hand[r] > 0),
    );
    const want = one(
      rng,
      RESOURCES.filter((r) => r !== give),
    );
    const others = rng.shuffle(state.seatOrder.filter((s) => s !== seat));
    if (give !== undefined && want !== undefined) {
      out.push(
        mine({
          type: 'PROPOSE_TRADE',
          give: { [give]: 1 },
          want: { [want]: 1 },
          to: chance(rng, 70) ? others : others.slice(0, 1),
        }),
      );
    }
  }

  // Trade with the bank towards the first thing there is a place for.
  const goal: Partial<Record<Resource, number>> =
    legalCityVertices(state, seat).length > 0 && me.remaining.cities > 0
      ? COSTS.city
      : spots.length > 0
        ? COSTS.settlement
        : COSTS.devCard;
  const take = RESOURCES.find((r) => me.hand[r] < (goal[r] ?? 0) && state.bank[r] > 0);
  const give = RESOURCES.find(
    (r) => r !== take && me.hand[r] - (goal[r] ?? 0) >= bankRate(state, seat, r),
  );
  if (take !== undefined && give !== undefined && chance(rng, 70)) {
    out.push(mine({ type: 'BANK_TRADE', give, giveCount: bankRate(state, seat, give), take }));
  }
  out.push(mine({ type: 'END_TURN' }));
  return out;
}

/** Moves the engine ought to refuse here, and some random ones that it may. */
function badMoves(state: GameState, rng: Rng): { seat: SeatId; action: unknown }[] {
  const seat = state.turn.activeSeat;
  const other = state.seatOrder.find((s) => s !== seat) ?? seat;
  const t = topologyOf(state.board);
  const edge = one(rng, t.edges) ?? '';
  const vertex = one(rng, t.vertices) ?? '';
  const resource = one(rng, RESOURCES) ?? 'brick';
  const own = (action: unknown) => ({ seat, action });
  const silly = randomMove(state, rng);
  return [
    ...(state.turn.phase === 'GAME_OVER' ? [] : [silly, randomMove(state, rng)]),
    own({ type: 'ROLL_DICE' }),
    own({ type: 'END_TURN' }),
    { seat: other, action: { type: 'END_TURN' } },
    { seat: other, action: { type: 'ROLL_DICE' } },
    { seat: 's3', action: { type: 'ROLL_DICE' } },
    own({ type: 'SETUP_PLACE_SETTLEMENT', vertex }),
    own({ type: 'SETUP_PLACE_ROAD', edge }),
    own({ type: 'BUILD_ROAD', edge }),
    own({ type: 'BUILD_SETTLEMENT', vertex }),
    own({ type: 'BUILD_CITY', vertex }),
    own({ type: 'BUILD_ROAD', edge: 'nowhere' }),
    own({ type: 'BUY_DEV_CARD' }),
    own({ type: 'PLAY_KNIGHT' }),
    own({ type: 'PLAY_ROAD_BUILDING' }),
    own({ type: 'PLAY_MONOPOLY', resource }),
    own({ type: 'PLAY_YEAR_OF_PLENTY', take: [resource, resource] }),
    own({ type: 'MOVE_ROBBER', hex: state.robberHex ?? '' }),
    own({ type: 'MOVE_ROBBER', hex: one(rng, t.hexes) }),
    own({ type: 'STEAL_FROM', seat: other }),
    own({ type: 'DISCARD', cards: { [resource]: 1 } }),
    { seat: other, action: { type: 'DISCARD', cards: { [resource]: 40 } } },
    own({
      type: 'BANK_TRADE',
      give: resource,
      giveCount: 1 + rng.int(4),
      take: one(rng, RESOURCES),
    }),
    own({ type: 'PROPOSE_TRADE', give: { ore: 1 }, want: { ore: 1 }, to: [other] }),
    own({ type: 'RESPOND_TRADE', tradeId: 't0', accept: true }),
    own({ type: 'CONFIRM_TRADE', tradeId: state.pendingTrade?.id ?? 't0', with: other }),
    own({ type: 'CANCEL_TRADE', tradeId: 't0' }),
    own({ type: 'NOT_AN_ACTION' }),
  ];
}

/** About thirty refused attempts over the whole game, with as many different reasons as there are. */
function refusedIn(states: readonly GameState[], rng: Rng): string[] {
  const found = new Map<RejectReason, { at: number; line: string }[]>();
  states.forEach((state, at) => {
    const tries = rng.shuffle(badMoves(state, rng)).slice(0, 8);
    for (const { seat, action } of tries) {
      const result = applyAction(state, action, seat);
      if (result.ok) continue;
      const list = found.get(result.error) ?? [];
      list.push({ at, line: `${at} ${seat} ${result.error} ${JSON.stringify(action)}` });
      found.set(result.error, list);
    }
  });
  const pools = [...found.keys()].sort().map((reason) => rng.shuffle(found.get(reason) ?? []));
  const chosen: { at: number; line: string }[] = [];
  for (let round = 0; chosen.length < REFUSED_PER_GAME; round += 1) {
    const next = pools.flatMap((pool) => pool.slice(round, round + 1));
    if (next.length === 0) break;
    chosen.push(...next.slice(0, REFUSED_PER_GAME - chosen.length));
  }
  return chosen.sort((a, b) => a.at - b.at || (a.line < b.line ? -1 : 1)).map((c) => c.line);
}

export function record(scenario: Scenario): Fixture {
  const config = configOf(scenario);
  const players = playersOf(scenario.players);
  const seed = scenario.seed ?? `golden-${scenario.name}`;
  const rng = new Rng(seedToState(`${seed}-moves`));
  let state = createGame(config, seed, players);
  const states = [state];
  const moves: string[] = [];
  const views = [`0 ${hashViews(state)}`];
  const keys = keysOf(state);
  const start = hashState(state);
  let scores: Fixture['scores'] = {};
  for (let tries = 0; state.winner === null; tries += 1) {
    if (tries >= MAX_TRIES) throw new Error(`${scenario.name}: nobody wins`);
    for (const move of wishes(state, rng)) {
      const result = applyAction(state, move.action, move.seat);
      if (!result.ok) continue;
      state = result.state;
      states.push(state);
      const after = `${move.seat} ${hashState(state)} ${hashEvents(state, result.events)}`;
      moves.push(`${after} ${JSON.stringify(move.action)}`);
      for (const e of result.events) if (e.type === 'GAME_WON') scores = e.scores;
      if (moves.length % 10 === 0 || state.winner !== null)
        views.push(`${moves.length} ${hashViews(state)}`);
      break;
    }
  }
  return {
    name: scenario.name,
    config,
    seed,
    players,
    keys,
    start,
    moves,
    views,
    refused: refusedIn(states, rng),
    winner: state.winner,
    scores,
  };
}

// --- checking -----------------------------------------------------------------------------------

export interface Checked {
  /** The first thing that is not as recorded, or null. */
  difference: string | null;
  states: GameState[];
  moves: { seat: SeatId; action: Action }[];
  events: GameEvent[];
}

/** `a b c {json}`: the words before the action, and the action. */
function split(line: string, words: number): [string[], unknown] {
  const parts = line.split(' ');
  return [parts.slice(0, words), JSON.parse(parts.slice(words).join(' '))];
}

/** Plays a recording again and compares all of it. */
export function check(fixture: Fixture): Checked {
  const out: Checked = { difference: null, states: [], moves: [], events: [] };
  const fail = (what: string): Checked => ({ ...out, difference: `${fixture.name}: ${what}` });
  let state = createGame(fixture.config, fixture.seed, fixture.players);
  out.states.push(state);
  if (hashState(state) !== fixture.start) return fail('the first state differs');
  const views = new Map(
    fixture.views.map((line) => [Number(line.split(' ')[0]), line.slice(line.indexOf(' ') + 1)]),
  );
  let scores: Fixture['scores'] = {};
  for (let at = 0; at <= fixture.moves.length; at += 1) {
    const seen = views.get(at);
    if (seen !== undefined && hashViews(state) !== seen)
      return fail(`the views after ${at} moves differ`);
    for (const line of fixture.refused) {
      if (!line.startsWith(`${at} `)) continue;
      const [[, seat, reason], action] = split(line, 3);
      const result = applyAction(state, action, seat as SeatId);
      const got = result.ok ? 'accepted' : result.error;
      if (got !== reason)
        return fail(`after ${at} moves ${seat} ${JSON.stringify(action)}: ${got}, not ${reason}`);
    }
    const line = fixture.moves[at];
    if (line === undefined) break;
    const [[seat, stateHash, eventsHash], action] = split(line, 3);
    const move = `move ${at} (${seat} ${JSON.stringify(action)})`;
    const result = applyAction(state, action, seat as SeatId);
    if (!result.ok) return fail(`${move} is refused: ${result.error}`);
    state = result.state;
    out.states.push(state);
    out.moves.push({ seat: seat as SeatId, action: action as Action });
    out.events.push(...result.events);
    if (hashState(state) !== stateHash) return fail(`${move} gives another state`);
    if (hashEvents(state, result.events) !== eventsHash) return fail(`${move} gives other events`);
    for (const e of result.events) if (e.type === 'GAME_WON') scores = e.scores;
  }
  if (!views.has(fixture.moves.length)) return fail('no views at the end');
  if (state.winner !== fixture.winner) return fail(`the winner is ${state.winner}`);
  if (hashState(scores) !== hashState(fixture.scores))
    return fail(`the scores are ${JSON.stringify(scores)}`);
  return out;
}

/** True when the land of a map is in more than one piece. */
export function inPieces(tiles: readonly string[]): boolean {
  const t = topology(tiles);
  const reached = new Set([t.hexes[0] ?? '']);
  for (const h of reached) for (const n of t.hexNeighbours[h] ?? []) reached.add(n);
  return reached.size < tiles.length;
}
