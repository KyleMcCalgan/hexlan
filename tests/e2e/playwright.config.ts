import { defineConfig, devices } from '@playwright/test';

// Another port lets two checkouts run their tests at the same time.
const PORT = process.env.E2E_PORT ?? '4173';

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
  webServer: {
    command: 'node tests/e2e/support/static-server.mjs',
    cwd: '../..',
    url: `http://localhost:${PORT}/__ping`,
    reuseExistingServer: !process.env.CI,
    env: { E2E_PORT: PORT },
  },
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
