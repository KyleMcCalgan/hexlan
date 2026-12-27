import { existsSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

// Another port lets two checkouts run their tests at the same time.
const PORT = process.env.E2E_PORT ?? '4173';
const RELAY_PORT = process.env.E2E_RELAY_PORT ?? '8798';
// The relay has packages of its own (`npm ci --prefix relay`); without them online.spec.ts is skipped.
const hasRelay = existsSync(new URL('../../relay/node_modules/wrangler', import.meta.url));

// Playwright requires a default export for its config file.
export default defineConfig({
  testDir: '.',
  testMatch: '**/*.spec.ts',
  globalSetup: './global-setup.ts',
  // One worker: the tests share one server and switch which build it serves.
  workers: 1,
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: { baseURL: `http://localhost:${PORT}/hexlan/`, serviceWorkers: 'allow' },
  webServer: [
    {
      command: 'node tests/e2e/support/static-server.mjs',
      cwd: '../..',
      url: `http://localhost:${PORT}/__ping`,
      reuseExistingServer: !process.env.CI,
      env: { E2E_PORT: PORT },
    },
    ...(hasRelay
      ? [
          {
            command: `npx wrangler dev --port ${RELAY_PORT} --var ALLOWED_ORIGINS:http://localhost:${PORT}`,
            cwd: '../../relay',
            port: Number(RELAY_PORT),
            reuseExistingServer: !process.env.CI,
            env: { WRANGLER_SEND_METRICS: 'false' },
          },
        ]
      : []),
  ],
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        // The 3D board needs WebGL; CI machines have no graphics card, so let Chromium draw in software.
        launchOptions: { args: ['--enable-unsafe-swiftshader'] },
      },
    },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
});
