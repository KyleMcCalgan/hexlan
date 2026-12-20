// Placeholder icon generator (docs/13-assets-and-branding/application-icons.md, P1-M3).
// Draws a simple geometric mark (hexagon ring and a diamond, no number disc) with no dependencies:
// 4x4 supersampling, then a minimal PNG encoder. The real icon replaces this in P6-M1.
// Keep the two colours in step with src/brand/brand.ts and src/app/styles.css.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crc32, deflateSync } from 'node:zlib';

const PAPER = [0xf4, 0xef, 0xe3];
const INK = [0x1f, 0x2a, 0x33];
const OUT = fileURLToPath(new URL('../public/', import.meta.url));

// Mark geometry as fractions of the canvas. R_OUTER < 0.33 keeps it inside the 66% safe zone.
const R_OUTER = 0.3;
const R_INNER = 0.19;
const DIAMOND = 0.075;

/** Pointy-top regular hexagon centred at the origin, circumradius r. */
function inHex(x, y, r) {
  const apothem = (r * Math.sqrt(3)) / 2;
  return [0, 60, 120].every((deg) => {
    const a = (deg * Math.PI) / 180;
    return Math.abs(x * Math.cos(a) + y * Math.sin(a)) <= apothem;
  });
}

function inMark(x, y) {
  const ring = inHex(x, y, R_OUTER) && !inHex(x, y, R_INNER);
  return ring || Math.abs(x) + Math.abs(y) <= DIAMOND;
}

function render(size) {
  const samples = 4;
  const raw = Buffer.alloc(size * (size * 3 + 1));
  for (let py = 0; py < size; py += 1) {
    raw[py * (size * 3 + 1)] = 0; // filter: none
    for (let px = 0; px < size; px += 1) {
      let hits = 0;
      for (let sy = 0; sy < samples; sy += 1) {
        for (let sx = 0; sx < samples; sx += 1) {
          const x = (px + (sx + 0.5) / samples) / size - 0.5;
          const y = (py + (sy + 0.5) / samples) / size - 0.5;
          if (inMark(x, y)) hits += 1;
        }
      }
      const cover = hits / (samples * samples);
      for (let c = 0; c < 3; c += 1) {
        raw[py * (size * 3 + 1) + 1 + px * 3 + c] = Math.round(
          PAPER[c] * (1 - cover) + INK[c] * cover,
        );
      }
    }
  }
  return raw;
}

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
}

function png(size) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8; // bit depth
  header[9] = 2; // colour type: RGB (opaque; iOS needs no transparency)
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(render(size), { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function hexPoints(r) {
  return [30, 90, 150, 210, 270, 330]
    .map((deg) => {
      const a = (deg * Math.PI) / 180;
      return `${(0.5 + r * Math.cos(a)).toFixed(4)},${(0.5 + r * Math.sin(a)).toFixed(4)}`;
    })
    .join(' ');
}

function svg() {
  const hex = (hexColour) => `#${hexColour.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
  const d = DIAMOND;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1" width="512" height="512">
  <rect width="1" height="1" fill="${hex(PAPER)}"/>
  <polygon points="${hexPoints(R_OUTER)}" fill="${hex(INK)}"/>
  <polygon points="${hexPoints(R_INNER)}" fill="${hex(PAPER)}"/>
  <polygon points="${0.5},${0.5 - d} ${0.5 + d},${0.5} ${0.5},${0.5 + d} ${0.5 - d},${0.5}" fill="${hex(INK)}"/>
</svg>
`;
}

mkdirSync(join(OUT, 'icons'), { recursive: true });
const files = {
  'icons/icon-192.png': png(192),
  'icons/icon-512.png': png(512),
  // The mark already sits inside the 66% safe zone and the background is full-bleed.
  'icons/icon-maskable-512.png': png(512),
  'icons/apple-touch-icon-180.png': png(180),
  'icons/favicon-32.png': png(32),
  'favicon.svg': Buffer.from(svg()),
};
for (const [name, data] of Object.entries(files)) {
  writeFileSync(join(OUT, name), data);
  console.log(`wrote public/${name} (${data.length} bytes)`);
}
