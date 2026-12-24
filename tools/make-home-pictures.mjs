// Takes the pictures on the cards of the home screen (src/ui/home/pictures/) from the 3D board's models.
//
// Run by hand, only when a model in src/board3d/models or a scene in home-pictures/shoot.ts changes:
// `node tools/make-home-pictures.mjs [folder]`. Like make-tile-pictures.mjs it is never part of a build and draws in
// software, so it gives the same pictures on every machine.
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = process.argv[2] ?? fileURLToPath(new URL('../src/ui/home/pictures/', import.meta.url));

const server = await createServer({
  root,
  mode: 'web',
  logLevel: 'error',
  server: { port: 4191 },
});
await server.listen();
const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error(e.message));
  await page.goto(new URL('tools/home-pictures/index.html', server.resolvedUrls.local[0]).href);
  await page.waitForFunction(() => globalThis.document.title === 'ready', null, {
    timeout: 60_000,
  });
  mkdirSync(out, { recursive: true });
  const isle = { width: 840, height: 640, quality: 0.82 };
  for (const [scene, size] of [
    ['play', isle],
    ['maps', isle],
    ['maps-tile', { width: 340, height: 300, quality: 0.85 }],
    ['replays', isle],
  ]) {
    const order = { scene, ...size };
    const url = await page.evaluate((o) => globalThis.shoot(o), order);
    const bytes = Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
    writeFileSync(`${out}/${scene}.webp`, bytes);
    console.log(`${scene}.webp ${(bytes.length / 1024).toFixed(1)} KB`);
  }
} finally {
  await browser.close();
  await server.close();
}
