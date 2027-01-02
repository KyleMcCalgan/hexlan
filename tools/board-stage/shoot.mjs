// Takes pictures of the board on the stage: `node tools/board-stage/shoot.mjs orders.json folder`, while a development
// server runs (STAGE_URL, http://localhost:5190 by default). An order is {name, width, height, scale, order, steps}:
// `order` is what stage.ts shows; `steps` are taps and waits, such as [["tap", 300, 200], ["wheel", 300, 200, -600]].
import { mkdirSync, readFileSync } from 'node:fs';
import process from 'node:process';
import { chromium } from '@playwright/test';

const [file, out = '.'] = process.argv.slice(2);
if (file === undefined) throw new Error('which orders?');
const orders = JSON.parse(readFileSync(file, 'utf8'));
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const url = `${process.env.STAGE_URL ?? 'http://localhost:5190'}/tools/board-stage/index.html`;
try {
  for (const { name, width, height, scale = 2, order, steps = [], motion = 'reduce' } of orders) {
    const page = await browser.newPage({
      viewport: { width, height },
      deviceScaleFactor: scale,
      reducedMotion: motion,
    });
    page.on('pageerror', (e) => {
      console.error(name, e.message);
    });
    page.on('console', (m) => {
      if (m.type() === 'error') console.error(name, m.text());
    });
    await page.goto(url);
    await page.waitForFunction(() => globalThis.document.title === 'ready', null, {
      timeout: 90_000,
    });
    await page.evaluate((o) => void globalThis.stage.show(o), order);
    const board = order.what === 'board' ? '#own ' : '';
    if (order.look === '3d')
      await page.waitForSelector(`${board}[data-renderer="3d"][data-ready="true"]`, {
        timeout: 90_000,
      });
    else await page.waitForSelector(`${board}[data-renderer="flat"]`);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(600);
    for (const [what, ...args] of steps) {
      if (what === 'tap') await page.mouse.click(args[0], args[1]);
      if (what === 'wheel') {
        await page.mouse.move(args[0], args[1]);
        await page.mouse.wheel(0, args[2]);
      }
      if (what === 'run') await page.evaluate(args[0]);
      if (what === 'shot') await page.screenshot({ path: `${out}/${name}-${args[0]}.png` });
      if (what === 'wait') await page.waitForTimeout(args[0]);
      if (what === 'log') console.log(name, JSON.stringify(await page.evaluate(args[0])));
      if (what !== 'run') await page.waitForTimeout(what === 'shot' ? 0 : 300);
    }
    await page.screenshot({ path: `${out}/${name}.png` });
    console.log(name);
    await page.close();
  }
} finally {
  await browser.close();
}
