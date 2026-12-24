import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { simOptions, workerCount } from './options';
import { isWrong, runShard } from './run';

// One of these runs for every worker (vitest.config.ts); summary.ts puts the parts together.
it('plays its share of the games', () => {
  const options = simOptions(process.env);
  const shard = Number(process.env.SIM_SHARD);
  const part = runShard(options, shard, workerCount(process.env));
  const dir = join(options.out, 'parts');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `shard-${shard}.json`), JSON.stringify(part));
  expect(part.games.filter(isWrong).length, 'games with an error').toBe(0);
});
