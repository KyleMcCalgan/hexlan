import { execSync } from 'node:child_process';
import { rmSync } from 'node:fs';

/** Builds the app twice (different commit strings) so the update flow can be tested. */
export default function globalSetup(): void {
  // Several runs side by side, each with its own port, share one build (E2E_BUILT=1).
  if (process.env.E2E_BUILT === '1') return;
  rmSync('.e2e', { recursive: true, force: true });
  for (const version of ['v1', 'v2']) {
    execSync(`npx vite build --mode web --outDir .e2e/${version} --emptyOutDir`, {
      stdio: 'inherit',
      env: { ...process.env, VITE_BASE: '/hexlan/', HEXLAN_COMMIT: `e2e-${version}` },
    });
  }
  // With online play, for online.spec.ts: the real relay on this machine.
  execSync('npx vite build --mode web --outDir .e2e/v4 --emptyOutDir', {
    stdio: 'inherit',
    env: {
      ...process.env,
      VITE_BASE: '/hexlan/',
      HEXLAN_COMMIT: 'e2e-v4',
      VITE_RELAY_URL: `ws://localhost:${process.env.E2E_RELAY_PORT ?? '8798'}`,
    },
  });
  // A development build: what only those have, such as the way into a game against the computer.
  execSync('npx vite build --mode web --outDir .e2e/v3 --emptyOutDir', {
    stdio: 'inherit',
    env: {
      ...process.env,
      VITE_BASE: '/hexlan/',
      HEXLAN_COMMIT: 'e2e-v3',
      NODE_ENV: 'development',
    },
  });
}
