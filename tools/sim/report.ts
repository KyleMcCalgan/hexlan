import type { Points } from './play';
import type { GameSummary, Part } from './run';

export interface Share {
  wins: number;
  share: number;
  /** Two standard errors. */
  margin: number;
}

export interface RuleReport {
  rules: string;
  games: number;
  a: Share;
  b: Share;
  firstSeat: Share;
  turns: { median: number; p95: number };
  actions: number;
  /** Average points of one side in one game. */
  points: { a: Points; b: Points };
  awardChanges: number;
  stuck: number;
  turnLimit: number;
  forced: number;
  nothing: number;
  failed: number;
  refused: number;
  broken: number;
}

export interface Report {
  rules: RuleReport[];
  /** Everything that depends on the machine. */
  times: { p50: number; p99: number; max: number; msPerGame: number };
}

function share(wins: number, games: number): Share {
  const p = games === 0 ? 0 : wins / games;
  return { wins, share: p, margin: games === 0 ? 0 : 2 * Math.sqrt((p * (1 - p)) / games) };
}

function quantile(sorted: readonly number[], q: number): number {
  return sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] ?? 0;
}

function ruleReport(rules: string, games: readonly GameSummary[]): RuleReport {
  const n = games.length;
  const sum = (value: (g: GameSummary) => number) => games.reduce((t, g) => t + value(g), 0);
  const count = (test: (g: GameSummary) => boolean) => games.filter(test).length;
  const average = (side: 'a' | 'b'): Points => {
    const of = (key: keyof Points) => sum((g) => g.points[side][key]) / Math.max(1, n);
    return {
      settlements: of('settlements'),
      cities: of('cities'),
      longestRoad: of('longestRoad'),
      largestArmy: of('largestArmy'),
      cards: of('cards'),
    };
  };
  const turns = games.map((g) => g.turns).sort((x, y) => x - y);
  return {
    rules,
    games: n,
    a: share(
      count((g) => g.winner === 'a'),
      n,
    ),
    b: share(
      count((g) => g.winner === 'b'),
      n,
    ),
    firstSeat: share(
      count((g) => g.firstWon === true),
      n,
    ),
    turns: { median: quantile(turns, 0.5), p95: quantile(turns, 0.95) },
    actions: sum((g) => g.actions) / Math.max(1, n),
    points: { a: average('a'), b: average('b') },
    awardChanges: sum((g) => g.awardChanges) / Math.max(1, n),
    stuck: count((g) => g.stuck),
    turnLimit: count((g) => g.turnLimit),
    forced: sum((g) => g.counters.forced),
    nothing: sum((g) => g.counters.nothing),
    failed: sum((g) => g.counters.failed),
    refused: sum((g) => g.counters.refused),
    broken: count((g) => g.problems.length > 0),
  };
}

/** Puts the shards together. The result does not depend on how the games were shared out. */
export function buildReport(parts: readonly Part[], order: readonly string[]): Report {
  const games = parts.flatMap((p) => p.games).sort((x, y) => x.index - y.index);
  const times = new Map<number, number>();
  for (const part of parts)
    for (const [bucket, n] of Object.entries(part.times))
      times.set(Number(bucket), (times.get(Number(bucket)) ?? 0) + n);
  const buckets = [...times].sort(([x], [y]) => x - y);
  const total = buckets.reduce((t, [, n]) => t + n, 0);
  const at = (q: number) => {
    let seen = 0;
    for (const [bucket, n] of buckets) {
      seen += n;
      if (seen >= q * total) return 1.05 ** bucket;
    }
    return 0;
  };
  return {
    rules: order.map((name) =>
      ruleReport(
        name,
        games.filter((g) => g.rules === name),
      ),
    ),
    times: {
      p50: at(0.5),
      p99: at(0.99),
      max: Math.max(0, ...parts.map((p) => p.slowest)),
      msPerGame: parts.reduce((t, p) => t + p.ms, 0) / Math.max(1, games.length),
    },
  };
}

const percent = (s: Share) => `${(100 * s.share).toFixed(1)}% ±${(100 * s.margin).toFixed(1)}`;

function pointsLine(p: Points): string {
  const f = (n: number) => n.toFixed(2);
  return `houses ${f(p.settlements)}, cities ${f(p.cities)}, road ${f(p.longestRoad)}, army ${f(p.largestArmy)}, cards ${f(p.cards)}`;
}

function full(r: RuleReport): string[] {
  return [
    `rules ${r.rules}: ${r.games} games`,
    `  A wins ${r.a.wins} (${percent(r.a)}), B wins ${r.b.wins} (${percent(r.b)})`,
    `  first seat wins ${r.firstSeat.wins} (${percent(r.firstSeat)})`,
    `  turns median ${r.turns.median}, p95 ${r.turns.p95}; actions per game ${r.actions.toFixed(0)}`,
    `  points A: ${pointsLine(r.points.a)}`,
    `  points B: ${pointsLine(r.points.b)}`,
    `  awards changing hands per game ${r.awardChanges.toFixed(2)}`,
    `  stuck ${r.stuck}, turn limit reached ${r.turnLimit}`,
    `  forced ${r.forced}, nothing ${r.nothing}, failed ${r.failed}, refused ${r.refused}, broken invariants ${r.broken}`,
  ];
}

function brief(r: RuleReport): string {
  return (
    `${r.rules.padEnd(15)} ${r.games} games, A ${percent(r.a)}, B ${percent(r.b)}, first ${percent(r.firstSeat)}, ` +
    `turns ${r.turns.median}/${r.turns.p95}, stuck ${r.stuck}, limit ${r.turnLimit}, ` +
    `forced/nothing/failed/refused ${r.forced}/${r.nothing}/${r.failed}/${r.refused}, broken ${r.broken}`
  );
}

export function reportText(report: Report, title: string): string {
  const [only] = report.rules;
  const t = report.times;
  return [
    title,
    ...(report.rules.length === 1 && only !== undefined ? full(only) : report.rules.map(brief)),
    `decision ms p50 ${t.p50.toFixed(3)}, p99 ${t.p99.toFixed(3)}, max ${t.max.toFixed(1)}; ms per game ${t.msPerGame.toFixed(1)}`,
  ].join('\n');
}
