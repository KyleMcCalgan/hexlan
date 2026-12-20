// Validates the colour tokens in src/ui/theme/tokens.css (docs/05-interface-and-design/design-system.md):
//  1. WCAG AA contrast for the text/background pairs actually used, and 3:1 for UI strokes;
//  2. the four player colours stay distinguishable under protanopia, deuteranopia and tritanopia
//     (CIE76 colour difference over simulated colours).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const css = readFileSync(
  fileURLToPath(new URL('../src/ui/theme/tokens.css', import.meta.url)),
  'utf8',
);
const tokens = Object.fromEntries(
  [...css.matchAll(/--color-([a-z0-9-]+):\s*(#[0-9a-fA-F]{6})/g)].map((m) => [m[1], m[2]]),
);
const get = (/** @type {string} */ name) => {
  const v = tokens[name];
  if (v === undefined) throw new Error(`unknown token ${name}`);
  return v;
};

/** @param {string} hex @returns {[number, number, number]} linear RGB 0..1 */
function linear(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
}
const luminance = (/** @type {string} */ hex) => {
  const [r, g, b] = linear(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
function ratio(/** @type {string} */ a, /** @type {string} */ b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// [foreground, background, minimum ratio, what it is]
const PAIRS = [
  ['ink-900', 'paper-50', 4.5, 'body text'],
  ['ink-900', 'paper-100', 4.5, 'body text'],
  ['ink-900', 'paper-200', 4.5, 'body text on raised panel'],
  ['ink-700', 'paper-100', 4.5, 'secondary text'],
  ['ink-700', 'paper-200', 4.5, 'secondary text on raised panel'],
  ['ink-500', 'paper-100', 4.5, 'hint text'],
  ['paper-50', 'ink-900', 4.5, 'text on ink button'],
  ['paper-50', 'accent-600', 4.5, 'primary button label'],
  ['accent-600', 'paper-100', 4.5, 'accent used as text or link'],
  ['ink-900', 'sea-300', 4.5, 'text over sea'],
  ['ok', 'paper-100', 4.5, 'status text'],
  ['warn', 'paper-100', 4.5, 'status text'],
  ['bad', 'paper-100', 4.5, 'status text'],
  ['seat-1', 'paper-100', 3, 'player colour as UI stroke'],
  ['seat-2', 'paper-100', 3, 'player colour as UI stroke'],
  ['seat-3', 'paper-100', 3, 'player colour as UI stroke'],
  ['seat-4', 'paper-100', 3, 'player colour as UI stroke'],
  ['ink-900', 'terrain-timber', 4.5, 'ink over terrain'],
  ['ink-900', 'terrain-fleece', 4.5, 'ink over terrain'],
  ['ink-900', 'terrain-grain', 4.5, 'ink over terrain'],
  ['ink-900', 'terrain-clay', 4.5, 'ink over terrain'],
  ['ink-900', 'terrain-stone', 4.5, 'ink over terrain'],
  ['ink-900', 'terrain-barren', 4.5, 'ink over terrain'],
];

// Colour-vision-deficiency simulation matrices (Machado et al. 2009, severity 1.0), on linear RGB.
const CVD = {
  protanopia: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deuteranopia: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  tritanopia: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039],
  ],
};
const mul = (m, v) => m.map((row) => row[0] * v[0] + row[1] * v[1] + row[2] * v[2]);
function toLab(/** @type {number[]} */ lin) {
  const [r, g, b] = lin.map((c) => Math.min(1, Math.max(0, c)));
  const x = (0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047;
  const y = 0.2126729 * r + 0.7151522 * g + 0.072175 * b;
  const z = (0.0193339 * r + 0.119192 * g + 0.9503041 * b) / 1.08883;
  const f = (t) => (t > 216 / 24389 ? Math.cbrt(t) : ((24389 / 27) * t + 16) / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}
const deltaE = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const MIN_SEAT_DELTA_E = 20;

let failures = 0;
console.log('Contrast (WCAG):');
for (const [fg, bg, min, what] of PAIRS) {
  const r = ratio(get(fg), get(bg));
  const ok = r >= min;
  if (!ok) failures += 1;
  console.log(
    `  ${ok ? 'ok  ' : 'FAIL'} ${r.toFixed(2).padStart(5)}:1 (min ${min})  ${fg} on ${bg}  - ${what}`,
  );
}

console.log(`\nPlayer colours, minimum colour difference (CIE76, need >= ${MIN_SEAT_DELTA_E}):`);
const seats = [1, 2, 3, 4].map((n) => `seat-${n}`);
for (const [mode, matrix] of [['normal vision', null], ...Object.entries(CVD)]) {
  let worst = Infinity;
  let worstPair = '';
  for (let i = 0; i < seats.length; i += 1) {
    for (let j = i + 1; j < seats.length; j += 1) {
      const lab = (/** @type {string} */ name) => {
        const lin = linear(get(name));
        return toLab(matrix === null ? lin : mul(matrix, lin));
      };
      const d = deltaE(lab(seats[i]), lab(seats[j]));
      if (d < worst) {
        worst = d;
        worstPair = `${seats[i]} / ${seats[j]}`;
      }
    }
  }
  const ok = worst >= MIN_SEAT_DELTA_E;
  if (!ok) failures += 1;
  console.log(
    `  ${ok ? 'ok  ' : 'FAIL'} ${worst.toFixed(1).padStart(5)}  ${mode} (closest: ${worstPair})`,
  );
}

if (failures > 0) {
  console.error(`\ncheck:contrast failed with ${failures} problem(s).`);
  process.exit(1);
}
console.log('\ncheck:contrast passed');
