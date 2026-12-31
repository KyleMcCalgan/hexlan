import { availableParallelism } from 'node:os';
import { resolve } from 'node:path';
import { BOT_NAMES, type BotName } from './bots';
import { DAILY_SETS, RULE_SETS, STANDARD, ruleSet } from './rules';
import type { RunOptions } from './run';

export interface SimOptions extends RunOptions {
  out: string;
}

type Env = Readonly<Record<string, string | undefined>>;

function whole(env: Env, name: string, fallback: number): number {
  const value = Number(env[name] ?? fallback);
  if (!Number.isInteger(value) || value < 0) throw new Error(`sim: ${name} must be a number`);
  return value;
}

function bot(env: Env, name: string): BotName {
  const value = env[name] ?? 'simple';
  const found = BOT_NAMES.find((b) => b === value);
  if (found === undefined) throw new Error(`sim: ${name} must be one of ${BOT_NAMES.join(', ')}`);
  return found;
}

export function workerCount(env: Env): number {
  return Math.max(1, whole(env, 'SIM_WORKERS', Math.floor(availableParallelism() / 2)));
}

function setsOf(rules: string): string[] {
  if (rules === 'all') return RULE_SETS.map((r) => r.name);
  if (rules === 'daily') return DAILY_SETS.map((r) => r.name);
  return rules.split(',').map((name) => ruleSet(name).name);
}

export function simOptions(env: Env): SimOptions {
  const rules = env.SIM_RULES ?? STANDARD.name;
  return {
    games: whole(env, 'SIM_GAMES', 200),
    a: bot(env, 'SIM_A'),
    b: bot(env, 'SIM_B'),
    seed: whole(env, 'SIM_SEED', 1),
    rules: setsOf(rules),
    turnLimit: whole(env, 'SIM_TURNS', 400),
    check: env.SIM_CHECK === '1',
    out: resolve(env.SIM_OUT ?? '.sim'),
  };
}
