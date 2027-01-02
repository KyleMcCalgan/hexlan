// Takes the pictures of the flat board (src/ui/board/pictures/) from the 3D board's models.
//
// Run by hand, only when a model of src/board3d changes: `node tools/make-tile-pictures.mjs`. It is never part
// of a build, so building needs no graphics. It draws in software (SwiftShader), so the same models give the same
// pictures on every machine. With names after it, it redraws only those: `... make-tile-pictures.mjs fog fog-turned`.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = fileURLToPath(new URL('../src/ui/board/pictures/', import.meta.url));
const TERRAINS = ['timber', 'fleece', 'grain', 'clay', 'stone', 'barren', 'gold', 'fog'];
const ANGLES = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];
/** A quarter turn the way the 3D board turns a long map on an upright screen: north comes to lie on the right. */
const QUARTER = -Math.PI / 2;

const only = process.argv.slice(2);
const orders = [
  ...TERRAINS.flatMap((terrain) =>
    [
      ['', 0],
      ['-turned', QUARTER],
    ].map(([suffix, turn]) => ({
      name: `${terrain}${suffix}`,
      order: { what: 'terrain', terrain, turn, scale: 150, quality: 0.75 },
    })),
  ),
  ...ANGLES.map((angle) => ({
    name: `harbour-${angle}`,
    order: { what: 'harbour', angle, scale: 90, quality: 0.75 },
  })),
  { name: 'robber', order: { what: 'robber', scale: 150, quality: 0.85 } },
  { name: 'pirate', order: { what: 'pirate', scale: 150, quality: 0.85 } },
].filter(({ name }) => only.length === 0 || only.includes(name));

const server = await createServer({
  root,
  mode: 'web',
  logLevel: 'error',
  server: { port: 4190 },
});
await server.listen();
const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error(e.message));
  await page.goto(new URL('tools/tile-pictures/index.html', server.resolvedUrls.local[0]).href);
  await page.waitForFunction(() => globalThis.document.title === 'ready', null, {
    timeout: 60_000,
  });
  if (only.length === 0) rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  let total = 0;
  for (const { name, order } of orders) {
    const url = await page.evaluate((o) => globalThis.shoot(o), order);
    const bytes = Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
    writeFileSync(`${out}${name}.webp`, bytes);
    total += bytes.length;
    console.log(`${name}.webp ${(bytes.length / 1024).toFixed(1)} KB`);
  }
  console.log(`${orders.length} pictures, ${(total / 1024).toFixed(0)} KB`);
} finally {
  await browser.close();
  await server.close();
}
