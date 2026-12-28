// The hidden game's fliers and tiles as SVG text (D-123), in the hand of the app's other pictures: flat fills, one shade,
// a thin dark edge. Text and not components, because the game draws them on a canvas and the badge puts them in its scene.
const p = (d: string, f: string, s = 'none', w = 1.4) =>
  `<path d="${d}" fill="${f}" stroke="${s}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
const c = (x: number, y: number, r: number, f: string, s = 'none', w = 1.4, ry = r, t = '') =>
  `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${ry}" fill="${f}" stroke="${s}" stroke-width="${w}" ${t}/>`;
/** A resource card, its foot on 0 0. */
const card = (f: string, a: number) =>
  `<g transform="rotate(${a})"><rect x="-6" y="-29" width="13" height="25" rx="2.4" fill="#fff6dc" stroke="#7a4a00" stroke-width="1.3"/><rect x="-3.7" y="-26.6" width="8.4" height="14" rx="1.3" fill="${f}"/><path d="M-3 -9H4" stroke="#dcc096" stroke-width="1.6"/></g>`;
const WOOL: readonly (readonly [number, number, number])[] = [
  [-14, 0, 8],
  [-9, -7, 8],
  [0, -10, 8.5],
  [9, -7, 8],
  [12, 1, 8],
  [7, 7, 8],
  [-2, 9, 8],
  [-11, 6, 7.5],
];
interface Look {
  /** Fallen in. */
  dead?: boolean;
  /** Without the goggles: a sheep that stays at home. */
  plain?: boolean;
}
export const sheep = (o: Look = {}) => {
  const eye = o.dead
    ? `<path d="M20.6 -8.6l5 5m0 -5l-5 5" stroke="#1f2a33" stroke-width="1.9" stroke-linecap="round"/>`
    : c(23.4, -6, 2.1, '#1f2a33') + c(24.2, -6.9, 0.75, '#fff');
  return (
    `<path d="M-11 11l-5 7M-4 13l-4 8M6 13l-3 8M12 10l0 8" stroke="#4a3b33" stroke-width="3.6" stroke-linecap="round" fill="none"/>` +
    c(-22, -2, 4.6, '#fff', '#6d6558') +
    WOOL.map(([x, y, r]) => c(x, y, r, '#fff', '#6d6558', 2.6)).join('') +
    WOOL.map(([x, y, r]) => c(x, y, r - 0.6, '#fff')).join('') +
    c(0, 0, 15, '#fff', 'none', 0, 10) +
    p('M-20 3Q-16 15 -2 16.4Q12 16 19 5Q12 11 0 11T-20 3z', '#e3dccd') +
    `<path d="M-12 -3q3 3.4 6.4 0M-3 -10q3 3.4 6.4 0M-7 6q3 3.4 6.4 0" stroke="#d2c9b8" stroke-width="1.7" fill="none" stroke-linecap="round"/>` +
    c(21, -3.5, 8, '#e9c9a8', '#6d5442', 1.5, 9.6, 'transform="rotate(-14 21 -3.5)"') +
    p('M24 5Q28.6 3 28.6 -1Q26 5 18 5.6Q21 7 24 5z', '#d3ab84') +
    p('M15 -5Q6 -8 5.4 0Q10 3 16 -1z', '#e9c9a8', '#6d5442') +
    c(16, -13, 4.6, '#fff', '#6d6558') +
    c(21.6, -14, 4.4, '#fff', '#6d6558') +
    c(18.8, -12, 3.6, '#fff') +
    (o.plain
      ? ''
      : p('M13 -9.6L20 -10.4', 'none', '#6b3d17', 3) +
        c(23.2, -6.2, 5.4, '#bfe6f5', '#a86b00', 2.4) +
        p('M20.4 -8.4q1.6 -2 3.6 -1.8', 'none', '#fff', 1.2)) +
    eye +
    (o.dead
      ? c(26, 1.6, 1.9, '#5e1a14', '#6d5442', 0.8)
      : p('M23.6 1.6q2 1.6 3.8 -.4', 'none', '#6d5442', 1.4))
  );
};
export const cardWing =
  card('#e2502b', -62) +
  card('#a3abb2', -38) +
  card('#e6c96a', -14) +
  c(0, 0, 3.4, '#6b3d17', '#3b2500', 1);
export const gull = (o: Look = {}) =>
  p('M-13 8l-7 5M-9 9l-7 6', 'none', '#d9822b', 2.4) +
  p(
    'M-30 -2L-18 -5Q-8 -13 6 -10Q8 -19 17 -18.500Q25 -17.500 24 -9Q22 11 0 11Q-14 11 -20 4L-31 5z',
    '#fffaf0',
    '#4a5661',
    1.6,
  ) +
  p('M-19 4Q-6 9 4 7T22 -3Q19 10.500 0 10.500Q-13 10.500 -19 4z', '#d9dfe2') +
  p('M-30 -2L-20 -4.500L-21 4L-31 5z', '#5a6771') +
  (o.dead
    ? `<path d="M15 -15l5 5m0 -5l-5 5" stroke="#1f2a33" stroke-width="1.900" stroke-linecap="round"/>`
    : c(18, -12.4, 1.9, '#1f2a33') + c(18.7, -13.2, 0.7, '#fff')) +
  p('M23.600 -14Q33 -13 35 -7.500Q32 -8 23.800 -7.200z', '#fbc02a', '#7a4a00', 1.3) +
  (o.dead
    ? ''
    : `<g transform="translate(33 -6) rotate(24) scale(.62) translate(0 30)">${card('#e2502b', 0)}</g>`);
export const gullWing =
  p('M-8 2Q-16 -14 -34 -26Q-14 -28 0 -17Q9 -9 9 2Q0 7 -8 2z', '#c3cad1', '#4a5661', 1.6) +
  p('M-34 -26Q-24 -27.300 -16.500 -25L-23 -17.600Q-28 -22 -34 -26z', '#3e4b56') +
  p('M-14 -16Q-4 -10 2 0M-7 -19Q2 -12 6 -2', 'none', '#8b949d', 1.3);
export const robber = (o: Look = {}) =>
  `<path d="M-14 9l-9 4M-12 13l-9 5" stroke="#231a40" stroke-width="5" stroke-linecap="round"/>` +
  p('M10 -6Q-4 -13 -18 2Q-20 14 -8 15Q8 15 13 7z', '#54428a', '#231a40', 1.6) +
  p('M-19 4Q-8 11 12 7Q7 15 -8 15Q-20 14 -19 4z', '#43336f') +
  `<g transform="translate(-4 17)">${p('M-7 -5C-13 4 -9 13 0 13S13 4 7 -5z', '#c98a4a', '#6b3d17')}${p('M-6 -9H6L7 -5H-7z', '#e7b277', '#6b3d17')}</g>` +
  p('M6 6Q4 -14 19 -22Q18 -18 22 -16Q31 -8 28 5Q17 12 6 6z', '#6d5aa3', '#231a40', 1.6) +
  c(19, -2.6, 9, '#f2cfa6', '#231a40', 1.3, 8.4) +
  p('M10.500 -7Q19 -9.500 28 -6.500L27.500 -1Q19 -3.500 10.500 -1z', '#1f2a33') +
  (o.dead
    ? `<path d="M13.500 -6l4 4m0 -4l-4 4M21.500 -6l4 4m0 -4l-4 4" stroke="#fff" stroke-width="1.500" stroke-linecap="round"/>`
    : c(16.5, -4.2, 3, '#fff', 'none', 0, 2.5) +
      c(24, -4.2, 2.8, '#fff', 'none', 0, 2.5) +
      c(17.5, -4, 1.4, '#12181d') +
      c(25, -4, 1.4, '#12181d')) +
  p(
    o.dead ? 'M17 4a2 2.200 0 1 0 4 0a2 2.200 0 1 0 -4 0z' : 'M15 1.600Q20 5.500 25 1',
    o.dead ? '#5e1a14' : 'none',
    '#12181d',
    1.5,
  );
export const cape =
  p(
    'M8 2Q-6 -20 -40 -24Q-33 -17 -36 -11Q-28 -9 -29 -2Q-20 -1 -20 7Q-6 9 8 2z',
    '#c22d1a',
    '#5c1706',
    1.7,
  ) + p('M8 2Q-8 -11 -36 -11Q-28 -9 -29 -2Q-20 -1 -20 7Q-6 9 8 2z', '#9b1f10');

// ---- tiles: a slab of island seen from a little above. The top face is centred on 0 0, 74 wide.
export const TERRAINS = ['lumber', 'brick', 'grain', 'ore', 'wool'] as const;
export type Terrain = (typeof TERRAINS)[number];
const T: Readonly<Record<Terrain, readonly [string, string, string, string]>> = {
  lumber: ['#2f8a4e', '#227040', '#1a5a33', '#134627'],
  brick: ['#d2683a', '#b8532a', '#9c4220', '#7d3217'],
  grain: ['#f0cd5e', '#dcb244', '#c39631', '#a07820'],
  ore: ['#a4adb5', '#87919b', '#6d7781', '#555e68'],
  wool: ['#93c94a', '#77ad38', '#5f922a', '#48751d'],
};
const face = 'M-37 0L-21 -9H21L37 0L21 9H-21z';
export const slab = (k: Terrain, h = 21) => {
  const [t, a, b, d] = T[k];
  return (
    p(`M-37 0L-21 9V${9 + h}L-37 ${h}z`, a) +
    p(`M-21 9H21V${9 + h}H-21z`, b) +
    p(`M21 9L37 0V${h}L21 ${9 + h}z`, d) +
    p(`M-37 ${h * 0.62}L-21 ${9 + h * 0.62}H21L37 ${h * 0.62}`, 'none', 'rgb(0 0 0 / .13)', 3) +
    p(face, '#f1dca2') +
    p('M-31.500 0L-18.500 -6.800H18.500L31.500 0L18.500 6.800H-18.500z', t) +
    p(`M-37 0V${h}L-21 ${9 + h}H21L37 ${h}V0L21 -9H-21z`, 'none', '#1f2a33', 1.5)
  );
};
const tree = (x: number, y: number, s: number) =>
  `<g transform="translate(${x} ${y}) scale(${s})">${p('M0 0H-8L0 -20L8 0z', '#2f7a34', '#123d20', 1.2)}${p('M0 0H8L0 -20z', '#1f5b2c')}</g>`;
/** What grows on the top tile of a stack. */
export const DECO: Readonly<Record<Terrain, string>> = {
  lumber: tree(-17, 1, 0.85) + tree(16, 0, 0.8) + tree(0, 5, 1.05),
  brick:
    p('M-22 3L-17 -11H-3L2 3z', '#c65a2d', '#5c260e', 1.2) +
    p('M-19.500 -4H-.600', 'none', '#eb9a6b', 2) +
    p('M2 5L5 -6H17L21 5z', '#b04a22', '#5c260e', 1.2) +
    p('M4 -.500H19', 'none', '#e58a5a', 1.8),
  grain: [
    [-16, 2],
    [1, 5],
    [17, 1],
  ]
    .map(
      ([x, y]) =>
        `<g transform="translate(${x} ${y}) scale(.78)">${p('M-3 0H3L2 -7Q9 -12 8 -20Q4 -17 3 -21Q0 -18 -1 -22Q-3 -18 -5 -20Q-8 -14 -2 -7z', '#e8b93c', '#8a6410', 1.2)}${p('M-2.600 -6.500H2.600', 'none', '#b5342a', 2)}</g>`,
    )
    .join(''),
  ore:
    p('M-24 3L-10 -17L4 3z', '#8b949d', '#3c4249', 1.2) +
    p('M-10 -17L4 3H-6z', '#67717b') +
    p('M-10 -17L-14.500 -10.500L-10.500 -12L-7 -9.500L-5 -10z', '#fffaf0') +
    p('M1 5L11 -9L23 5z', '#9aa3ab', '#3c4249', 1.2) +
    p('M11 -9L23 5H14z', '#6d7781'),
  wool:
    `<g transform="translate(-9 -5) scale(.5)">${sheep({ plain: true })}</g>` +
    p('M9 4a5 5 0 0 1 9 -4a4 4 0 0 1 5 4z', '#5fa53a', '#2f6b1c', 1.2),
};
export const cloud = p(
  'M10 36a10 10 0 0 1 4-19 15 15 0 0 1 28-6 13 13 0 0 1 22 7 10 10 0 0 1 14 18z',
  '#fff',
);
