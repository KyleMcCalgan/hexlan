// Makes the pictures for the video channel (docs/13-assets-and-branding/video-channel.md): profile picture, banner,
// the thumbnail of the release film, and the same thumbnail with a play button for the README.
//
// Run by hand: `node tools/make-channel-pictures.mjs`. The words on the thumbnail can be given for a later film:
// `node tools/make-channel-pictures.mjs "v1.1" "What is new"`. Never part of a build.
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const channel = `${root}assets-src/channel/`;
const [big = 'v1.0', small = 'release'] = process.argv.slice(2);

const server = await createServer({
  root,
  mode: 'web',
  logLevel: 'error',
  server: { port: 4196 },
});
await server.listen();
const base = server.resolvedUrls.local[0];
const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
try {
  const studio = await browser.newPage();
  studio.on('pageerror', (e) => console.error(e.message));
  await studio.goto(new URL('tools/home-pictures/index.html', base).href);
  await studio.waitForFunction(() => globalThis.document.title === 'ready', null, {
    timeout: 60_000,
  });
  const isles = {};
  for (const [scene, width, height] of [
    ['isle-large', 1500, 900],
    ['isle-left', 1000, 762],
    ['isle-right', 1000, 762],
  ])
    isles[scene] = await studio.evaluate((o) => globalThis.shoot(o), {
      scene,
      width,
      height,
      quality: 0.95,
      over: 2,
    });
  await studio.close();

  const page = await browser.newPage({ viewport: { width: 2560, height: 1440 } });
  await page.goto(new URL('tools/channel-pictures/index.html', base).href);
  await page.evaluate(
    async ({ pictures, words }) => {
      const { document } = globalThis;
      for (const img of document.querySelectorAll('[data-isle]'))
        img.src = pictures[img.dataset.isle];
      for (const el of document.querySelectorAll('[data-word]'))
        el.textContent = words[el.dataset.word];
      await Promise.all([...document.images].map((img) => img.decode()));
      await document.fonts.ready;
    },
    { pictures: isles, words: { big, small } },
  );
  mkdirSync(channel, { recursive: true });
  const take = async (id, path, options) => {
    await page.evaluate((shown) => {
      for (const el of globalThis.document.body.children) el.hidden = el.id !== shown;
    }, id);
    const bytes = await page.locator(`#${id}`).screenshot(options);
    writeFileSync(path, bytes);
    console.log(`${path.slice(root.length)} ${(bytes.length / 1024).toFixed(0)} KB`);
  };
  const jpeg = { type: 'jpeg', quality: 92 };
  await take('profile', `${channel}profile.png`, { type: 'png' });
  await take('banner', `${channel}banner.jpg`, jpeg);
  await take('thumbnail', `${channel}thumbnail.jpg`, jpeg);
  await page.evaluate(() => globalThis.document.body.classList.add('for-readme'));
  await take('thumbnail', `${root}docs/images/readme/video.jpg`, { type: 'jpeg', quality: 84 });
} finally {
  await browser.close();
  await server.close();
}
