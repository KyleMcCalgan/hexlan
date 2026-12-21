// Rebuilds every model from source: Blender scripts -> build/raw/*.glb -> optimise -> public/assets/.
//
//   npm run models                      all models
//   npm run models -- --only terrain    one group (terrain, tokens, pieces, harbour, environment)
//   npm run models -- --render          also write preview renders to build/renders
//
// Blender is found through $BLENDER, then PATH, then the usual install folders.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const only = args.includes('--only') ? args[args.indexOf('--only') + 1].split(',') : null;
const render = args.includes('--render');
const skipOptimize = args.includes('--no-optimize');

function findBlender() {
  if (process.env.BLENDER && existsSync(process.env.BLENDER)) return process.env.BLENDER;
  const probe = spawnSync('blender', ['--version'], { encoding: 'utf8', shell: process.platform === 'win32' });
  if (probe.status === 0) return 'blender';
  const candidates = [];
  if (process.platform === 'win32') {
    for (const base of [process.env.ProgramFiles, process.env['ProgramFiles(x86)']].filter(Boolean)) {
      const dir = join(base, 'Blender Foundation');
      if (existsSync(dir)) {
        for (const v of readdirSync(dir).sort().reverse()) candidates.push(join(dir, v, 'blender.exe'));
      }
    }
  } else if (process.platform === 'darwin') {
    candidates.push('/Applications/Blender.app/Contents/MacOS/Blender');
  } else {
    candidates.push('/usr/bin/blender', '/snap/bin/blender', '/usr/local/bin/blender');
  }
  return candidates.find((c) => existsSync(c)) ?? null;
}

const blender = findBlender();
if (!blender) {
  console.error('Blender not found. Install Blender 4.2+ (5.x tested), or set BLENDER to the executable path.');
  process.exit(1);
}

const groups = ['terrain', 'tokens', 'pieces', 'harbour', 'environment'];
for (const group of groups.filter((g) => !only || only.includes(g))) {
  console.log(`\n== ${group}`);
  const extra = render ? ['--render', join(root, 'build', 'renders')] : [];
  const r = spawnSync(
    blender,
    ['--background', '--factory-startup', '--python', join(root, 'scripts', 'blender', `${group}.py`), '--', ...extra],
    { stdio: 'inherit', shell: false },
  );
  if (r.status !== 0) {
    console.error(`Blender failed on ${group}`);
    process.exit(r.status ?? 1);
  }
}
if (!skipOptimize) {
  const r = spawnSync(process.execPath, [join(root, 'scripts', 'export', 'optimize.mjs')], { stdio: 'inherit' });
  process.exit(r.status ?? 0);
}
