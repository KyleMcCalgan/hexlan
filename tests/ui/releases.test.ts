import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { RULES_VERSION } from '../../src/engine';
import { aboutEn } from '../../src/i18n';
import { PROTOCOL_VERSION } from '../../src/protocol';
import { RELEASES, everyoneUpdates, noteKey, type Release } from '../../src/ui/about/releases';
import { dayText } from '../../src/ui/about/text';

const releases: readonly Release[] = RELEASES;
const json = (file: string) =>
  JSON.parse(readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8')) as {
    version: string;
    packages?: Record<string, { version?: string }>;
  };
/** `0.10.2` as one number that can be compared. */
const rank = (version: string) =>
  version.split('.').reduce((sum, part) => sum * 1000 + Number(part), 0);

describe('release notes', () => {
  it('start with the version of the package', () => {
    const lock = json('package-lock.json');
    expect(RELEASES[0].version).toBe(json('package.json').version);
    expect(lock.version).toBe(RELEASES[0].version);
    expect(lock.packages?.['']?.version).toBe(RELEASES[0].version);
  });

  it('know with whom the newest version can play', () => {
    // A new protocol or new rules need a new minor version with notes (release-and-update-process.md).
    expect(RELEASES[0].protocol).toBe(PROTOCOL_VERSION);
    expect(RELEASES[0].rules).toBe(RULES_VERSION);
  });

  it('go back in time', () => {
    for (const [i, release] of releases.entries()) {
      expect(release.version).toMatch(/^\d+\.\d+\.\d+$/);
      expect(new Date(release.date).toISOString().slice(0, 10)).toBe(release.date);
      const before = releases[i + 1];
      if (before === undefined) continue;
      expect(rank(release.version), release.version).toBeGreaterThan(rank(before.version));
      expect(release.date >= before.date, release.version).toBe(true);
    }
  });

  it('say that everybody has to update only in a minor version, but for one', () => {
    const marked = releases.filter((r, i) => everyoneUpdates(r, releases[i + 1]));
    // The owner's choice of number (D-120).
    const exception = '0.7.2';
    expect(marked.map((r) => r.version)).toContain(exception);
    expect(marked.slice(-6).map((r) => r.version)).toEqual([
      '0.7.0',
      '0.6.0',
      '0.5.0',
      '0.4.0',
      '0.3.0',
      '0.2.0',
    ]);
    for (const { version } of marked) if (version !== exception) expect(version).toMatch(/\.0$/);
    // The same protocol and rules: older phones can still join.
    expect(everyoneUpdates({ ...RELEASES[0], version: '0.6.1' }, RELEASES[0])).toBe(false);
  });

  it('have a title and three to six lines each, and the catalogue has nothing else', () => {
    const used = releases.flatMap(({ version, notes }) => {
      expect(notes.length, version).toBeGreaterThanOrEqual(3);
      expect(notes.length, version).toBeLessThanOrEqual(6);
      return ['title', ...notes.map((note) => note.id)].map((id) => noteKey(version, id));
    });
    expect(new Set(used).size).toBe(used.length);
    expect(used.sort()).toEqual(
      Object.keys(aboutEn)
        .filter((key) => /^\d/.test(key))
        .sort(),
    );
    for (const [key, text] of Object.entries(aboutEn)) expect(text.trim(), key).not.toBe('');
  });

  it('show the same day everywhere', () => {
    expect(dayText('2026-12-27')).toBe('27 December 2026');
  });
});
