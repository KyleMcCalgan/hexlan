import { execSync } from 'node:child_process';
import { rmSync } from 'node:fs';

/** Builds the app twice (different commit strings) so the update flow can be tested. */
export default function globalSetup(): void {
  rmSync('.e2e', { recursive: true, force: true });
  for (const version of ['v1', 'v2']) {
    execSync(`npx vite build --mode web --outDir .e2e/${version} --emptyOutDir`, {
      stdio: 'inherit',
      env: { ...process.env, VITE_BASE: '/hexlan/', HEXLAN_COMMIT: `e2e-${version}` },
    });
  }
}
