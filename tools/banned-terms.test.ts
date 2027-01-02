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

// Written backwards, so that the scanner finds nothing in this file.
const back = (text: string) => Array.from(text).reverse().join('');
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

describe('banned-terms scanner, names of the expansions', () => {
  const single = back('rerafaes');
  const pairs = [
    [back('seitic'), back('sthgink')],
    [back('sredart'), back('snairabrab')],
  ] as const;

  it('finds the one-word name, alone, plural and in compounds', () => {
    for (const text of [single, `${single}s`, `The ${capital(single)}s box`, `my_${single}Mode`]) {
      expect(findBanned(text), text).toEqual([{ line: 1, len: single.length }]);
    }
  });

  it('finds the two-word names however the words are joined', () => {
    const joiners = [
      ' ',
      '  ',
      '\t',
      '-',
      '_',
      '+',
      '',
      '&',
      ' & ',
      ' &amp; ',
      '&nbsp;&amp;&nbsp;',
    ];
    const words = [' and ', '-and-', '_and_', 'And', 'and', ' n ', " 'n' ", '-n-'];
    for (const [first, second] of pairs) {
      for (const joiner of [...joiners, ...words]) {
        const text = `ok\nthe ${first}${joiner}${second} box`;
        expect(
          findBanned(text).map((h) => h.line),
          JSON.stringify(joiner),
        ).toEqual([2]);
      }
      expect(findBanned(first + capital(second))).toHaveLength(1);
      expect(findBanned(`${first}And${capital(second)}`.toUpperCase())).toHaveLength(1);
    }
  });

  it('reports the length of the letters, never the word', () => {
    const [first, second] = pairs[0];
    expect(findBanned(`${first} & ${second}`)).toEqual([
      { line: 1, len: first.length + second.length },
    ]);
  });

  it('passes the words on their own and words that something else keeps apart', () => {
    for (const [first, second] of pairs) {
      for (const text of [
        first,
        second,
        `three ${first}, two ${second}`,
        `${first}: 4, ${second}: 2`,
        `${first}, ${second}`,
        `'${first}', '${second}'`,
        `${first}\n${second}`,
        `${first}\r\nand ${second}`,
        `${first} && ${second}`,
        `${first} / ${second}`,
        `${first}. ${capital(second)}`,
        `${first} or ${second}`,
        `${first} and two ${second}`,
        `${second} and ${first}`,
      ]) {
        expect(findBanned(text), text).toEqual([]);
      }
    }
  });
});
