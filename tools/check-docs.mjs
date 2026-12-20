// Documentation consistency check (docs/10-development-and-workflow/ci-cd.md, rule 9).
// Checks: relative links and #anchors resolve; every doc has the maturity line and a Purpose
// heading; referenced ids (F, E, D, Q, R, ADR, P-milestones) exist in their home documents.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DOCS = join(ROOT, 'docs');

/** @param {string} dir @param {string[]} out */
function walk(dir, out) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (name.endsWith('.md')) out.push(full);
  }
  return out;
}

const files = [...walk(DOCS, []), join(ROOT, 'AGENTS.md'), join(ROOT, 'README.md')];
const read = (/** @type {string} */ f) => readFileSync(f, 'utf8');
const rel = (/** @type {string} */ f) => relative(ROOT, f).split('\\').join('/');
const errors = [];
const fail = (/** @type {string} */ f, /** @type {string} */ msg) =>
  errors.push(`${rel(f)}: ${msg}`);

/** GitHub-style heading slug. */
function slug(/** @type {string} */ heading) {
  return heading
    .trim()
    .toLowerCase()
    .replace(/`/g, '')
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .replace(/\s/g, '-');
}
const anchorCache = new Map();
function anchorsOf(/** @type {string} */ file) {
  if (!anchorCache.has(file)) {
    const set = new Set();
    for (const line of read(file).split('\n')) {
      const m = /^#{1,6}\s+(.*)$/.exec(line);
      if (m?.[1] !== undefined) set.add(slug(m[1]));
    }
    anchorCache.set(file, set);
  }
  return anchorCache.get(file);
}

// ---- ids defined in their home documents
const docPath = (/** @type {string} */ p) => join(ROOT, p);
const idsIn = (/** @type {string} */ file, /** @type {RegExp} */ re) =>
  new Set(read(docPath(file)).match(re) ?? []);
const defined = {
  F: idsIn('docs/00-review/architecture-review.md', /\bF-\d\d\b/g),
  E: idsIn('docs/00-review/evidence-log.md', /\bE-\d\d\b/g),
  D: idsIn('docs/12-project-management/decision-log.md', /\bD-\d{3}\b/g),
  Q: idsIn('docs/12-project-management/open-questions.md', /\bQ-\d\d\b/g),
  R: idsIn('docs/12-project-management/risk-register.md', /\bR-\d\d\b/g),
  ADR: new Set(
    readdirSync(docPath('docs/02-architecture/architecture-decisions'))
      .map((n) => /^adr-(\d{3})-/.exec(n)?.[1])
      .filter((n) => n !== undefined)
      .map((n) => `ADR-${n}`),
  ),
  M: new Set(),
};
for (const f of walk(docPath('docs/12-project-management/phases'), [])) {
  for (const m of read(f).matchAll(/^#{2,4}\s+(P\d-M\d)\b/gm)) defined.M.add(m[1]);
}
const REFS = [
  ['F', /\bF-\d\d\b/g],
  ['E', /\bE-\d\d\b/g],
  ['D', /\bD-\d{3}\b/g],
  ['Q', /\bQ-\d\d\b/g],
  ['R', /\bR-\d\d\b/g],
  ['ADR', /\bADR-\d{3}\b/g],
  ['M', /\bP[0-6]-M\d\b/g],
];
// Ranges such as "F-01..F-26" or "G0...G6" only name their endpoints; the handoff is frozen history.
const SKIP_IDS = new Set([join(DOCS, 'PROJECT_HANDOFF.md')]);

for (const file of files) {
  const text = read(file);
  const isDoc = file.startsWith(DOCS) && !file.endsWith('README.md');
  const isAdr = /adr-\d{3}-/.test(rel(file));
  if (isAdr) {
    // ADRs follow the ADR template (docs/10-development-and-workflow/templates.md), not the doc skeleton.
    if (!/^> \*\*Status:\*\*/m.test(text)) fail(file, 'missing "> **Status:**" line');
    if (!/^## Decision\b/m.test(text)) fail(file, 'missing "## Decision" heading');
  } else if (isDoc && !SKIP_IDS.has(file)) {
    if (!/^> \*\*Maturity:\*\*/m.test(text)) fail(file, 'missing "> **Maturity:**" line');
    if (!/^## (Purpose|Overview)\b/m.test(text)) fail(file, 'missing "## Purpose" heading');
  }
  // links
  const noCode = text.replace(/```[\s\S]*?```/g, '');
  for (const m of noCode.matchAll(/\]\(([^)\s]+)\)/g)) {
    const target = m[1] ?? '';
    if (/^(https?:|mailto:)/.test(target)) continue;
    const [pathPart = '', hash] = target.split('#');
    const targetFile = pathPart === '' ? file : resolve(dirname(file), pathPart);
    if (!existsSync(targetFile)) {
      fail(file, `broken link: ${target}`);
      continue;
    }
    if (
      hash !== undefined &&
      hash !== '' &&
      targetFile.endsWith('.md') &&
      !anchorsOf(targetFile).has(hash)
    ) {
      fail(file, `missing anchor: ${target}`);
    }
  }
  // ids
  if (SKIP_IDS.has(file)) continue;
  for (const [kind, re] of REFS) {
    for (const id of new Set(noCode.match(re) ?? [])) {
      if (!defined[kind].has(id)) fail(file, `unknown id ${id}`);
    }
  }
}

if (errors.length > 0) {
  console.error(errors.join('\n'));
  console.error(`\ncheck:docs failed with ${errors.length} problem(s).`);
  process.exit(1);
}
console.log(`check:docs passed (${files.length} files)`);
