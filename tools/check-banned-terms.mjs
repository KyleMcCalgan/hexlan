// Scans the repository (file names and text contents) for banned terms.
// Prints file, line and length only, never the matched word. Exit code 1 on any hit.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findBanned } from './banned-terms.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SKIP_DIRS = new Set([
  '.git',
  'node_modules',
  'dist',
  'dist-android',
  'coverage',
  'build',
  '.gradle',
  'playwright-report',
  'test-results',
  // Builds for the browser tests, and what the relay's tool writes: both name this folder's path.
  '.e2e',
  '.wrangler',
  // Local reference material, ignored by git.
  'references',
]);
// Skipped by their path from the root: other sessions' worktrees, ignored by git.
const SKIP_PATHS = new Set(['.claude/worktrees']);
const SKIP_FILES = new Set(['package-lock.json']);
const TEXT_EXT = new Set([
  '.md',
  '.ts',
  '.tsx',
  '.js',
  '.mjs',
  '.cjs',
  '.json',
  '.html',
  '.css',
  '.svg',
  '.yml',
  '.yaml',
  '.txt',
  '.csv',
  '.py',
  '.kt',
  '.java',
  '.gradle',
  '.xml',
  '.properties',
  '.webmanifest',
  '.toml',
  '.gitignore',
  '.gitattributes',
]);

/** @param {string} dir @param {string[]} out */
function walk(dir, out) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      const rel = relative(ROOT, full).split('\\').join('/');
      if (!SKIP_DIRS.has(name) && !SKIP_PATHS.has(rel)) walk(full, out);
    } else if (!SKIP_FILES.has(name)) {
      out.push(full);
    }
  }
  return out;
}

let failures = 0;
for (const file of walk(ROOT, [])) {
  const rel = relative(ROOT, file).split('\\').join('/');
  for (const hit of findBanned(rel)) {
    console.error(`banned term in file name: ${rel} (${hit.len} letters)`);
    failures += 1;
  }
  const ext = extname(file) || file.slice(file.lastIndexOf('/') + 1);
  if (!TEXT_EXT.has(ext.toLowerCase()) && !TEXT_EXT.has(`.${ext.toLowerCase()}`)) continue;
  for (const hit of findBanned(readFileSync(file, 'utf8'))) {
    console.error(`banned term in ${rel}:${hit.line} (${hit.len} letters)`);
    failures += 1;
  }
}
if (failures > 0) {
  console.error(
    `check:banned failed with ${failures} hit(s). Use the codename "voldemort" for the reference game.`,
  );
  process.exit(1);
}
console.log('check:banned passed');
