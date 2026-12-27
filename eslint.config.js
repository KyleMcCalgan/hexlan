import js from '@eslint/js';
import importX from 'eslint-plugin-import-x';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import { boundaryConfigs } from './tools/lint/boundaries.js';

export default tseslint.config(
  {
    ignores: [
      // A package of its own, with its own compiler settings.
      'relay',
      'dist',
      'dist-android',
      'coverage',
      'node_modules',
      'android',
      'docs',
      'references',
      'tests/fixtures',
      '.e2e',
      'test-results',
      'playwright-report',
      'prototypes',
      // Agents' worktrees hold whole copies of the repository, builds included.
      '.claude',
    ],
  },
  {
    // Inline `eslint-disable` comments are not allowed anywhere, so there can be no `any` exceptions.
    linterOptions: { noInlineConfig: true, reportUnusedDisableDirectives: 'error' },
  },
  js.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    extends: [tseslint.configs.strictTypeChecked, tseslint.configs.stylisticTypeChecked],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      'no-console': 'error',
      'no-restricted-syntax': [
        'error',
        { selector: 'TSEnumDeclaration', message: 'Use string-literal unions, not enums.' },
      ],
      '@typescript-eslint/no-explicit-any': 'error',
      // Numbers in template strings are safe and common; the strict preset rejects them by default.
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      '@typescript-eslint/consistent-type-imports': [
        'error',
        { fixStyle: 'separate-type-imports' },
      ],
    },
  },
  {
    files: ['**/*.{ts,tsx}'],
    plugins: { 'import-x': importX },
    settings: { 'import-x/resolver': { node: { extensions: ['.ts', '.tsx', '.js', '.mjs'] } } },
    rules: {
      'import-x/no-cycle': 'error',
      'import-x/no-default-export': 'error',
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: reactHooks.configs.recommended.rules,
    languageOptions: { globals: globals.browser },
  },
  ...boundaryConfigs,
  {
    // Plain JS tooling: no type information.
    files: ['**/*.{js,mjs}'],
    extends: [tseslint.configs.disableTypeChecked],
    languageOptions: { globals: globals.node },
  },
  {
    // Tool configs that tools require to be default exports.
    files: [
      'vite.config.ts',
      'eslint.config.js',
      'tests/e2e/global-setup.ts',
      'tests/e2e/playwright.config.ts',
      'tools/readme-pictures/playwright.config.ts',
      'tools/sim/vitest.config.ts',
      'tools/sim/summary.ts',
    ],
    rules: { 'import-x/no-default-export': 'off' },
  },
  {
    files: ['**/*.test.{ts,tsx}', 'tests/**/*.ts', 'tools/**/*.ts', 'vite.config.ts'],
    languageOptions: { globals: globals.node },
  },
  {
    // Engine tests and their kit look things up in plain-JSON state a lot; `as string` there is
    // clearer than a non-null assertion (which AGENTS.md section 6 keeps out of engine code).
    files: ['src/engine/**/*.test.ts', 'src/engine/testing/**/*.ts', 'tests/**/*.ts'],
    rules: { '@typescript-eslint/non-nullable-type-assertion-style': 'off' },
  },
);
