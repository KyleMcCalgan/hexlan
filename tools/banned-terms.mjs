// Banned-terms scanner (ADR-009, legal-and-ip). The repository is public, so the
// banned words must NOT appear here in plain text. Only hashes are stored:
// for every run of letters in the scanned text we hash each substring whose length
// matches a banned word, so compounds such as "xyzword" and camel case are caught.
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
];

const LENGTHS = [...new Set(BANNED.map((b) => b.len))];

/** @param {string} s */
function fnv32(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/** @param {string} s */
function sha256(s) {
  return createHash('sha256').update(s).digest('hex');
}

/**
 * Returns the 1-based line numbers (and the matched length, never the word) of every hit.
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
  });
  return hits;
}
