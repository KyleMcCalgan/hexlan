import { defineConfig, devices } from '@playwright/test';

const PORT = '4190';

// Playwright requires a default export for its config file.
export default defineConfig({
  testDir: '.',
  testMatch: 'shoot.ts',
  globalSetup: '../../tests/e2e/global-setup.ts',
  workers: 1,
  timeout: 120_000,
  outputDir: '../../test-results/readme',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: `http://localhost:${PORT}/hexlan/`,
    deviceScaleFactor: 2,
    launchOptions: { args: ['--enable-unsafe-swiftshader'] },
  },
  webServer: {
    command: 'node tests/e2e/support/static-server.mjs',
    cwd: '../..',
    url: `http://localhost:${PORT}/__ping`,
    env: { E2E_PORT: PORT },
  },
});
