import { performance } from 'node:perf_hooks';
import { BOTS, type BotName } from './bots';
import { playGame, type Counters, type LoggedMove, type Player, type Points } from './play';
import { ruleSet } from './rules';

export interface RunOptions {
  games: number;
  a: BotName;
  b: BotName;
  seed: number;
  rules: string[];
  turnLimit: number;
  check: boolean;
}

/** What is kept of one game for the report. */
export interface GameSummary {
  rules: string;
  index: number;
  winner: 'a' | 'b' | null;
  firstWon: boolean | null;
  turns: number;
  actions: number;
  points: { a: Points; b: Points };
  awardChanges: number;
  stuck: boolean;
  turnLimit: boolean;
  counters: Counters;
  problems: string[];
}

export interface Failure {
  rules: string;
  index: number;
  seed: string;
  a: BotName;
  b: BotName;
  /** The side in seat s0. */
  s0: 'a' | 'b';
  reasons: string[];
  moves: LoggedMove[];
}

export interface Part {
  games: GameSummary[];
  failures: Failure[];
  /** Decision times, counted by `bucketOf`. */
  times: Record<string, number>;
  slowest: number;
  ms: number;
}

export const MOST_FAILURES = 50;

/** Buckets 5% wide, so that millions of decision times stay a small file. */
export function bucketOf(ms: number): number {
  return Math.round(Math.log(Math.max(ms, 0.001)) / Math.log(1.05));
}

export function seedOf(base: number, pair: number): string {
  return `sim-${base}-${String(pair).padStart(7, '0')}`;
}

/** Errors come before games that only went on for too long. */
export function failureOrder(x: Failure, y: Failure): number {
  const dull = (f: Failure) => (f.reasons.every((r) => r === 'stuck' || r === 'turnLimit') ? 1 : 0);
  return dull(x) - dull(y) || x.rules.localeCompare(y.rules) || x.index - y.index;
}

/** Plays the games of one shard. Every seed is played twice with the sides swapped, and both stay in one shard. */
export function runShard(options: RunOptions, shard: number, shards: number): Part {
  const part: Part = { games: [], failures: [], times: {}, slowest: 0, ms: 0 };
  for (const name of options.rules) {
    const rules = ruleSet(name);
    for (let index = 0; index < options.games; index += 1) {
      const pair = Math.floor(index / 2);
      if (pair % shards !== shard) continue;
      const swapped = index % 2 === 1;
      const a: Player = { id: 'a', make: BOTS[options.a] };
      const b: Player = { id: 'b', make: BOTS[options.b] };
      const drawn = seedOf(options.seed, pair);
      const seed = rules.seed?.(drawn) ?? drawn;
      const start = performance.now();
      const result = playGame({
        seed,
        config: rules.config,
        prepare: rules.prepare,
        bots: swapped ? { s0: b, s1: a } : { s0: a, s1: b },
        turnLimit: options.turnLimit,
        check: options.check,
      });
      part.ms += performance.now() - start;
      for (const ms of result.decisionMs) {
        const bucket = bucketOf(ms);
        part.times[bucket] = (part.times[bucket] ?? 0) + 1;
        part.slowest = Math.max(part.slowest, ms);
      }
      const sideOf = (seat: string) => ((seat === 's0') !== swapped ? 'a' : 'b');
      const summary: GameSummary = {
        rules: name,
        index,
        winner: result.winner === null ? null : sideOf(result.winner),
        firstWon: result.winner === null ? null : result.winner === result.firstSeat,
        turns: result.turns,
        actions: result.actions,
        points: swapped
          ? { a: result.points.s1, b: result.points.s0 }
          : { a: result.points.s0, b: result.points.s1 },
        awardChanges: result.awardChanges,
        stuck: result.stuck,
        turnLimit: result.turnLimit,
        counters: result.counters,
        problems: result.problems,
      };
      part.games.push(summary);
      const reasons = [
        ...(result.problems.length > 0 ? ['invariant or loop'] : []),
        ...Object.entries(result.counters).flatMap(([k, n]) => (n > 0 ? [k] : [])),
        ...(result.stuck ? ['stuck'] : []),
        ...(result.turnLimit ? ['turnLimit'] : []),
      ];
      if (reasons.length > 0) {
        part.failures.push({
          rules: name,
          index,
          seed,
          a: options.a,
          b: options.b,
          s0: swapped ? 'b' : 'a',
          reasons: [...reasons, ...result.problems.slice(0, 5)],
          moves: result.moves,
        });
        part.failures.sort(failureOrder);
        part.failures.length = Math.min(part.failures.length, MOST_FAILURES);
      }
    }
  }
  return part;
}

/** True when the game did something that must never happen. */
export function isWrong(game: GameSummary): boolean {
  const { forced, nothing, failed, refused } = game.counters;
  return game.problems.length > 0 || forced + nothing + failed + refused > 0;
}
