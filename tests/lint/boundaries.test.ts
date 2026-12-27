import { readFileSync } from 'node:fs';
import { ESLint } from 'eslint';
import tseslint from 'typescript-eslint';
import { describe, expect, it } from 'vitest';
import { boundaryConfigs } from '../../tools/lint/boundaries.js';

// These tests prove that the boundary rules are enforced (P1-M1-T3). The fixtures are stored
// as .txt so normal lint never sees them, and are linted here as if they lived under src/.
const eslint = new ESLint({
  cwd: process.cwd(),
  overrideConfigFile: true,
  overrideConfig: [
    { files: ['**/*.ts'], languageOptions: { parser: tseslint.parser } },
    ...boundaryConfigs,
  ],
});

async function lintFixture(fixture: string, asPath: string) {
  const code = readFileSync(`tests/fixtures/lint/${fixture}`, 'utf8');
  const [result] = await eslint.lintText(code, { filePath: asPath });
  return result?.messages ?? [];
}

describe('import boundaries and engine purity', () => {
  it('rejects window, Date and Math.random in the engine', async () => {
    const rules = (await lintFixture('engine-uses-window.ts.txt', 'src/engine/fixture.ts')).map(
      (m) => m.ruleId,
    );
    expect(rules).toContain('no-restricted-globals');
    expect(rules).toContain('no-restricted-properties');
  });

  it('rejects the engine importing brand or ui (including deep and relative paths)', async () => {
    const messages = await lintFixture('engine-imports-ui.ts.txt', 'src/engine/fixture.ts');
    const restricted = messages.filter(
      (m) => m.ruleId === '@typescript-eslint/no-restricted-imports',
    );
    expect(restricted).toHaveLength(2);
  });

  it('allows ui to use engine types only, and not transport at all', async () => {
    const messages = await lintFixture('ui-imports-transport.ts.txt', 'src/ui/fixture.ts');
    const restricted = messages.filter(
      (m) => m.ruleId === '@typescript-eslint/no-restricted-imports',
    );
    // transport: forbidden; engine value import: forbidden; engine type import: allowed.
    expect(restricted).toHaveLength(2);
  });

  it('lets the protocol import engine values through its index only (ADR-010)', async () => {
    const messages = await lintFixture('protocol-imports-engine.ts.txt', 'src/protocol/fixture.ts');
    const restricted = messages.filter(
      (m) => m.ruleId === '@typescript-eslint/no-restricted-imports',
    );
    // engine index: allowed. Deep engine path: forbidden. brand: forbidden.
    expect(restricted).toHaveLength(2);
  });

  it('lets ui load the 3D board with import() only, and keeps the renderer apart (ADR-011)', async () => {
    const rule = '@typescript-eslint/no-restricted-imports';
    const ui = await lintFixture('ui-imports-board3d.ts.txt', 'src/ui/fixture.ts');
    // The static value import is the only problem: types and import() are allowed.
    expect(ui.filter((m) => m.ruleId === rule).map((m) => m.line)).toEqual([1]);
    const board = await lintFixture('board3d-imports-ui.ts.txt', 'src/board3d/fixture.ts');
    expect(board.filter((m) => m.ruleId === rule)).toHaveLength(2);
  });

  it('lets the computer opponent use the engine through its index and nothing else (ADR-012)', async () => {
    const messages = await lintFixture('bot-breaks-rules.ts.txt', 'src/bot/fixture.ts');
    const lines = (rule: string) => messages.filter((m) => m.ruleId === rule).map((m) => m.line);
    // session, ui and a deep engine path: forbidden. The engine's index: allowed.
    expect(lines('@typescript-eslint/no-restricted-imports')).toEqual([1, 2, 3]);
    expect(lines('no-restricted-globals')).toEqual([8]);
    expect(lines('no-restricted-properties')).toEqual([8]);
  });

  it('lets the session take types from the computer opponent, and no code', async () => {
    const messages = await lintFixture('session-imports-bot.ts.txt', 'src/session/fixture.ts');
    const restricted = messages.filter(
      (m) => m.ruleId === '@typescript-eslint/no-restricted-imports',
    );
    expect(restricted.map((m) => m.line)).toEqual([1]);
  });

  it('lets ui take types from the badge rules, and use its own badges folder (ADR-013)', async () => {
    const messages = await lintFixture('ui-imports-badges.ts.txt', 'src/ui/screens/fixture.ts');
    const restricted = messages.filter(
      (m) => m.ruleId === '@typescript-eslint/no-restricted-imports',
    );
    // The deep path breaks two rules at once.
    expect([...new Set(restricted.map((m) => m.line))]).toEqual([1, 2, 3]);
  });

  it('keeps the badge rules pure, with engine types only (ADR-013)', async () => {
    const messages = await lintFixture('badges-break-rules.ts.txt', 'src/badges/fixture.ts');
    const lines = (rule: string) => messages.filter((m) => m.ruleId === rule).map((m) => m.line);
    expect(lines('@typescript-eslint/no-restricted-imports')).toEqual([1, 2]);
    expect(lines('no-restricted-globals')).toEqual([5]);
  });

  it('accepts a clean engine file', async () => {
    expect(await lintFixture('engine-clean.ts.txt', 'src/engine/fixture.ts')).toEqual([]);
  });
});
