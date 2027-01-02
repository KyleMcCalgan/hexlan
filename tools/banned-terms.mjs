// Banned-terms scanner (ADR-009, legal-and-ip). The repository is public, so the
// banned words must NOT appear here in plain text. Only hashes are stored:
// for every run of letters in the scanned text we hash each substring whose length
// matches a banned word, so compounds such as "xyzword" and camel case are caught.
// Banned phrases are hashed as one word and looked for once the things that can join
// the words of a name (see `squeeze`) have been taken out of the line.
import { createHash } from 'node:crypto';

/** @type {ReadonlyArray<{ len: number; fnv: number; sha256: string }>} */
export const BANNED = [
  {
    len: 5,
    fnv: 1619994804,
    sha256: '5a30976afc62b3368a95ddbc6efe1168cf90b5d5cef7741b11edecf5b32916ae',
  },
  {
    len: 6,
    fnv: 3529326851,
    sha256: 'f69b570aa7d6a95d4cadfe110cc9b33a2bc67b015e805be5a3f58c0dd0f68fbc',
  },
  {
    len: 8,
    fnv: 1711754737,
    sha256: '527a110c8af63377fa676d0d791a3d148a44d409d9d510381ec772438a924bcb',
  },
  {
    len: 8,
    fnv: 1900343166,
    sha256: 'f47a73386767a4f1d2d07ae6ae6fcee8007d8b68725d6daf03bb2cf8c909e7aa',
  },
];

/** Names of several words, hashed without anything between the words. One entry per length. */
const PHRASES = [
  {
    len: 13,
    fnv: 172602544,
    sha256: '144a961834f361fee51ff6069c7a3144573c895e396197fe61e1ec14aaddb56a',
  },
  {
    len: 14,
    fnv: 1581742926,
    sha256: '7bf0eeea08d80f06508d954fa7924f6a4c9b0b5e33959163b6752fd31da4027a',
  },
  {
    len: 16,
    fnv: 1860582983,
    sha256: '06b5e9a871983468dab3794d5ecccb16b9c7b36b047164728b233e9b5f595e91',
  },
  {
    len: 17,
    fnv: 171621273,
    sha256: 'd83f7a4846479eed0f336b4612729fd9987e6b02da56e8db0f2ca2f4ac782b5d',
  },
  {
    len: 18,
    fnv: 3212232843,
    sha256: 'fb3501a6060212b082695e9b0bba655718515433517246bb212283605feba12c',
  },
  {
    len: 20,
    fnv: 79717584,
    sha256: '74ef30adab777b73e5baa9b29a97cd3af3fe4a5c87010be7860551366e636176',
  },
];

const LENGTHS = [...new Set(BANNED.map((b) => b.len))];
const PHRASE_BY_LENGTH = new Map(PHRASES.map((p) => [p.len, p]));
const SHORTEST_PHRASE = Math.min(...PHRASE_BY_LENGTH.keys());
const LONGEST_PHRASE = Math.max(...PHRASE_BY_LENGTH.keys());

const FNV_START = 0x811c9dc5;

/** @param {number} h @param {number} code */
function fnvStep(h, code) {
  return Math.imul(h ^ code, 0x01000193) >>> 0;
}

/** @param {string} s */
function fnv32(s) {
  let h = FNV_START;
  for (let i = 0; i < s.length; i += 1) h = fnvStep(h, s.charCodeAt(i));
  return h;
}

/**
 * Joins words that only spaces, hyphens, underscores, "+", a single "&" (or its HTML
 * entity) or "'n'" keep apart. Anything else, such as a comma, a colon, "&&" or a new
 * line, still separates them. "and", "n" and camel case need nothing: they are letters.
 * @param {string} line lower case
 */
function squeeze(line) {
  return line
    .replace(/&amp;|&nbsp;/g, (entity) => (entity === '&amp;' ? '&' : ' '))
    .replace(/['’]n['’]?(?![a-z])/g, 'n')
    .replace(/(?<!&)&(?!&)|[\s_+-]+/g, '');
}

/**
 * Lengths of the banned phrases in a run of letters, in one pass from each start.
 * @param {string} run
 */
function phraseLengths(run) {
  const found = [];
  for (let i = 0; i + SHORTEST_PHRASE <= run.length; i += 1) {
    let h = FNV_START;
    const end = Math.min(run.length, i + LONGEST_PHRASE);
    for (let j = i; j < end; j += 1) {
      h = fnvStep(h, run.charCodeAt(j));
      const phrase = PHRASE_BY_LENGTH.get(j - i + 1);
      if (phrase?.fnv === h && phrase.sha256 === sha256(run.slice(i, j + 1))) {
        found.push(phrase.len);
      }
    }
  }
  return found;
}

/** @param {string} s */
function sha256(s) {
  return createHash('sha256').update(s).digest('hex');
}

/**
 * Returns the 1-based line numbers (and the matched length, never the word) of every hit.
 * A name split over two lines is not found.
 * @param {string} text
 * @returns {Array<{ line: number; len: number }>}
 */
export function findBanned(text) {
  const hits = [];
  const lines = text.toLowerCase().split('\n');
  lines.forEach((line, index) => {
    for (const run of line.match(/[a-z]+/g) ?? []) {
      for (const len of LENGTHS) {
        for (let i = 0; i + len <= run.length; i += 1) {
          const piece = run.slice(i, i + len);
          const f = fnv32(piece);
          for (const b of BANNED) {
            if (b.len === len && b.fnv === f && b.sha256 === sha256(piece)) {
              hits.push({ line: index + 1, len });
            }
          }
        }
      }
    }
    for (const run of squeeze(line).match(/[a-z]+/g) ?? []) {
      for (const len of phraseLengths(run)) hits.push({ line: index + 1, len });
    }
  });
  return hits;
}
