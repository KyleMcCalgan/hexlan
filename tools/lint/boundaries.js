// Import-boundary and purity rules (docs/02-architecture/application-structure.md, D-022).
// Kept separate from eslint.config.js so tests/lint/boundaries.test.ts can lint fixtures with
// exactly these rules.
import tseslint from 'typescript-eslint';

/**
 * ALLOWED[from][to]: 'value' = any import, 'types' = `import type` only.
 * Anything missing is forbidden. `app` may import everything (bootstrap).
 */
const ALLOWED = {
  engine: {},
  // ADR-012: the computer opponent is pure and knows the engine only.
  bot: { engine: 'value' },
  // ADR-010: the protocol reuses the engine's Zod schemas (values), through engine/index.ts only.
  protocol: { engine: 'value' },
  transport: { protocol: 'value' },
  session: {
    engine: 'value',
    protocol: 'value',
    transport: 'value',
    persistence: 'value',
    // ADR-012: types only; `app` hands the session a loader for the code.
    bot: 'types',
  },
  // ADR-013: the badge rules are pure and read finished games only.
  badges: { engine: 'types' },
  persistence: { engine: 'types', protocol: 'types', platform: 'value' },
  platform: {},
  stores: {
    engine: 'types',
    protocol: 'types',
    session: 'value',
    persistence: 'value',
    platform: 'value',
    // ADR-013: loaded with import(), so that the app starts without them.
    badges: 'types',
  },
  // "iface only" for session is a Phase 4 task: the session index will export the interface only.
  ui: {
    engine: 'types',
    protocol: 'types',
    session: 'value',
    platform: 'value',
    stores: 'value',
    brand: 'value',
    i18n: 'value',
    // ADR-011: types only, so the renderer (and three.js) can only be loaded with import().
    board3d: 'types',
    badges: 'types',
  },
  // ADR-011: draws plain data; knows nothing of the app.
  board3d: {},
  brand: {},
  i18n: {},
};
const MODULES = [
  'engine',
  'bot',
  'badges',
  'protocol',
  'transport',
  'session',
  'persistence',
  'platform',
  'stores',
  'ui',
  'board3d',
  'i18n',
  'brand',
  'app',
];

/**
 * The engine's own random test player is a file called `bot`, not the module.
 * @param {string} to
 */
const notThese = (to) => (to === 'bot' ? ['!**/testing/bot'] : []);

/**
 * How a file of `from` can name the module `to`. The interface has a folder called `badges` too, so there only the
 * paths that lead out of `src/ui` are meant.
 * @param {string} from
 * @param {string} to
 */
const namesOf = (from, to) =>
  from === 'ui' && to === 'badges'
    ? { index: ['@/badges', '../../badges'], deep: ['@/badges/**', '../../badges/**'] }
    : { index: [`@/${to}`, `**/${to}`], deep: [`@/${to}/**`, `**/${to}/**`] };

/** @param {string} from */
function patternsFor(from) {
  const rules = ALLOWED[from] ?? {};
  const patterns = [];
  for (const to of MODULES) {
    if (to === from) continue;
    const kind = rules[to];
    const { index, deep } = namesOf(from, to);
    if (kind === undefined) {
      patterns.push({
        group: [...index, ...deep, ...notThese(to)],
        caseSensitive: true,
        message: `${from} must not import ${to} (docs/02-architecture/application-structure.md).`,
      });
      continue;
    }
    // Allowed, but only through the module's index.ts: no deep imports.
    patterns.push({
      group: deep,
      message: `Import ${to} through its index.ts only; no deep imports.`,
    });
    if (kind === 'types') {
      patterns.push({
        group: [...index, ...notThese(to)],
        caseSensitive: true,
        allowTypeImports: true,
        message: `${from} may only use \`import type\` from ${to}.`,
      });
    }
  }
  return patterns;
}

const PURE_GLOBALS = [
  'Date',
  'crypto',
  'setTimeout',
  'setInterval',
  'localStorage',
  'sessionStorage',
  'window',
  'document',
  'navigator',
  'fetch',
  'performance',
  'process',
].map((name) => ({
  name,
  message: `Not allowed in engine, protocol, bot or badges: they must be pure and deterministic.`,
}));

export const boundaryConfigs = [
  ...MODULES.filter((m) => m !== 'app').map((m) => ({
    name: `boundaries/${m}`,
    files: [`src/${m}/**/*.{ts,tsx}`],
    plugins: { '@typescript-eslint': tseslint.plugin },
    rules: { '@typescript-eslint/no-restricted-imports': ['error', { patterns: patternsFor(m) }] },
  })),
  {
    name: 'purity/engine-protocol-bot-badges',
    files: ['src/engine/**/*.ts', 'src/protocol/**/*.ts', 'src/bot/**/*.ts', 'src/badges/**/*.ts'],
    plugins: { '@typescript-eslint': tseslint.plugin },
    rules: {
      'no-restricted-globals': ['error', ...PURE_GLOBALS],
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: 'Use the PRNG that is handed in.' },
      ],
      '@typescript-eslint/no-non-null-assertion': 'error',
    },
  },
];
