import { describe, expect, it } from 'vitest';
import { findBanned } from './banned-terms.mjs';

// The banned word is built from char codes so it never appears in the repository.
const word = String.fromCharCode(99, 97, 116, 97, 110);

describe('banned-terms scanner', () => {
  const scan = findBanned;

  it('finds the word, compounds and camel case, reporting line numbers', () => {
    expect(scan(`ok\nthe ${word} game\nxx${word.toUpperCase()}App`).map((h) => h.line)).toEqual([
      2, 3,
    ]);
  });

  it('passes the codename and ordinary text', () => {
    expect(scan('voldemort and hexlan, island trading')).toEqual([]);
  });
});
