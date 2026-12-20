// Dependency licence report (docs/02-architecture/application-structure.md, "Licences").
// Runtime (production) dependencies must be permissive; copyleft or unknown licences fail the
// run. Development-only dependencies are listed with a warning because they are not shipped.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const lock = JSON.parse(readFileSync(join(ROOT, 'package-lock.json'), 'utf8'));

const PERMISSIVE = new Set([
  'MIT',
  'ISC',
  'Apache-2.0',
  'BSD-2-Clause',
  'BSD-3-Clause',
  '0BSD',
  'BlueOak-1.0.0',
  'CC0-1.0',
  'Unlicense',
  'Python-2.0',
  'CC-BY-4.0',
  'OFL-1.1',
  'Zlib',
]);

/** @param {unknown} raw */
function normalise(raw) {
  if (typeof raw === 'string') return raw;
  if (raw !== null && typeof raw === 'object' && 'type' in raw && typeof raw.type === 'string')
    return raw.type;
  return 'UNKNOWN';
}

/** An SPDX expression passes when every AND-clause has at least one permissive alternative. */
function isPermissive(/** @type {string} */ expr) {
  const cleaned = expr.replace(/[()]/g, ' ');
  return cleaned
    .split(/\s+AND\s+/i)
    .every((clause) => clause.split(/\s+OR\s+/i).some((id) => PERMISSIVE.has(id.trim())));
}

const rows = [];
for (const [path, info] of Object.entries(lock.packages ?? {})) {
  if (path === '' || !path.includes('node_modules/')) continue;
  const name = path.slice(path.lastIndexOf('node_modules/') + 'node_modules/'.length);
  const manifest = join(ROOT, path, 'package.json');
  let licence = normalise(info.license);
  if (licence === 'UNKNOWN' && existsSync(manifest)) {
    const pkg = JSON.parse(readFileSync(manifest, 'utf8'));
    licence = normalise(pkg.license ?? pkg.licenses?.[0]);
  }
  rows.push({
    name,
    version: info.version,
    licence,
    runtime: info.dev !== true && info.optional !== true,
  });
}

const runtime = rows.filter((r) => r.runtime);
const bad = runtime.filter((r) => !isPermissive(r.licence));
const devBad = rows.filter((r) => !r.runtime && !isPermissive(r.licence));

console.log(`Runtime dependencies: ${runtime.length}`);
for (const r of runtime) console.log(`  ${r.name}@${r.version}  ${r.licence}`);
console.log(`Development-only dependencies: ${rows.length - runtime.length}`);
for (const r of devBad) console.warn(`  warning (dev only): ${r.name}@${r.version}  ${r.licence}`);

if (bad.length > 0) {
  for (const r of bad) console.error(`  NOT PERMISSIVE: ${r.name}@${r.version}  ${r.licence}`);
  console.error('licences failed: runtime dependencies must use permissive licences.');
  process.exit(1);
}
console.log('licences passed');
