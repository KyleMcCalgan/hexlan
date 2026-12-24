import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { workerCount } from './options';

// The simulation of the computer opponent (npm run sim). `npm test` does not pick up *.sim.ts files.
const root = fileURLToPath(new URL('../..', import.meta.url));
const workers = workerCount(process.env);

export default defineConfig({
  root,
  test: {
    globalSetup: ['tools/sim/summary.ts'],
    pool: 'forks',
    maxWorkers: workers,
    fsModuleCache: false,
    cache: false,
    projects: Array.from({ length: workers }, (_, shard) => ({
      test: {
        name: `shard-${shard}`,
        root,
        environment: 'node',
        include: ['tools/sim/shard.sim.ts'],
        env: { SIM_SHARD: String(shard) },
        testTimeout: 0,
      },
    })),
  },
});
