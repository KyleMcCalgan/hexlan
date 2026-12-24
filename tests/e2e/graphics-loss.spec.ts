import { chromium, expect, test, type Browser, type Page } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import { enterName } from './support/home';

/**
 * The painted ground, harbour signs and numbers after the browser has lost its graphics process (PF-01).
 *
 * Only a real graphics card shows the fault: drawn in software, canvases are in ordinary memory anyway. So
 * this spec starts its own Chromium, and skips where there is no card, as in CI. A skip proves nothing, and a
 * pass says nothing about phones (AGENTS.md rule 2).
 */
test.beforeEach(async ({ request }) => {
  await request.get(`http://localhost:${process.env.E2E_PORT ?? '4173'}/__switch/v1`);
});

const GPU_ARGS = ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'];
const SOFTWARE = /swiftshader|llvmpipe|softpipe|basic render|software/i;
const SHOTS = process.env.GPU_SHOTS;

/** The name of the card that draws WebGL, or an empty string without one. */
const rendererName = (page: Page) =>
  page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (gl === null) return '';
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(gl.getParameter(info?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return name;
  });

const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();
const preview = (page: Page) => page.getByTestId('map-preview');
const board = (page: Page) => preview(page).locator('.board-surface canvas');

/** Draws a map with harbours in the editor: its preview is a 3D board that can be made again and again. */
async function openEditor(page: Page): Promise<void> {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto('./');
  await enterName(page, 'Ana');
  await page.evaluate(() => {
    dispatchEvent(new PopStateEvent('popstate', { state: { screen: 'map-editor' } }));
  });
  await expect(page.locator('[data-testid="map-grid"] svg')).toBeVisible();
  await press(page, 'Shapes');
  await page.getByRole('button', { name: 'Lake' }).click();
  await press(page, 'Harbours');
  await press(page, 'Add some for me');
}

async function openPreview(page: Page): Promise<Buffer> {
  await press(page, 'Preview');
  await expect(preview(page)).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
  await expect(preview(page)).toHaveAttribute('data-renderer', '3d');
  return picture(page);
}

/** A screenshot of the board once two in a row are the same. */
async function picture(page: Page): Promise<Buffer> {
  let last = await board(page).screenshot();
  await expect(async () => {
    await page.waitForTimeout(150);
    const next = await board(page).screenshot();
    const same = next.equals(last);
    last = next;
    expect(same).toBe(true);
  }).toPass({ timeout: 15_000 });
  return last;
}

async function crashGraphics(browser: Browser): Promise<void> {
  const session = await browser.newBrowserCDPSession();
  await session.send('Browser.crashGpuProcess');
  await session.detach();
}

/** Shares of the board's pixels that are near black, and that differ clearly from the earlier picture. */
const measure = (page: Page, before: Buffer, after: Buffer) =>
  page.evaluate(
    async (sources) => {
      const [was, is] = await Promise.all(
        sources.map(async (source) => {
          const image = new Image();
          image.src = `data:image/png;base64,${source}`;
          await image.decode();
          const canvas = document.createElement('canvas');
          canvas.width = image.width;
          canvas.height = image.height;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          ctx?.drawImage(image, 0, 0);
          return ctx?.getImageData(0, 0, image.width, image.height).data;
        }),
      );
      if (!was || is?.length !== was.length) throw new Error('pictures cannot be compared');
      let blackBefore = 0;
      let black = 0;
      let changed = 0;
      const dark = (data: Uint8ClampedArray, i: number) =>
        Math.max(data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0) < 40;
      for (let i = 0; i < is.length; i += 4) {
        if (dark(was, i)) blackBefore += 1;
        if (dark(is, i)) black += 1;
        if ([0, 1, 2].some((c) => Math.abs((was[i + c] ?? 0) - (is[i + c] ?? 0)) > 40))
          changed += 1;
      }
      const pixels = is.length / 4;
      return {
        blackBefore: blackBefore / pixels,
        black: black / pixels,
        changed: changed / pixels,
      };
    },
    [before.toString('base64'), after.toString('base64')],
  );

const CASES = [
  {
    title: 'between two boards',
    file: 'between',
    run: async (browser: Browser, page: Page) => {
      await press(page, 'Close');
      await expect(preview(page)).toHaveCount(0);
      await crashGraphics(browser);
      await expect.poll(() => rendererName(page), { timeout: 20_000 }).not.toBe('');
      return openPreview(page);
    },
  },
  {
    title: 'while a board is open',
    file: 'open',
    run: async (browser: Browser, page: Page) => {
      const restored = board(page).evaluate(
        (canvas) =>
          new Promise<void>((done) => {
            canvas.addEventListener('webglcontextrestored', () => {
              // Two frames on, the scene has drawn itself again.
              requestAnimationFrame(() => {
                requestAnimationFrame(() => {
                  done();
                });
              });
            });
          }),
      );
      // The listener must be in place before the crash.
      await page.evaluate(() => undefined);
      await crashGraphics(browser);
      await restored;
      return picture(page);
    },
  },
];

for (const { title, file, run } of CASES) {
  test(`the board keeps its pictures when the graphics process dies ${title}`, async ({
    baseURL,
    browserName,
  }, info) => {
    test.skip(
      browserName !== 'chromium',
      'only Chromium can be told to crash its graphics process',
    );
    test.setTimeout(90_000);
    // A browser of its own: it draws on the card, and after a few crashes Chromium stops using it.
    const browser = await chromium.launch({ channel: 'chromium', args: GPU_ARGS });
    try {
      const page = await browser.newPage(baseURL === undefined ? {} : { baseURL });
      await page.goto('./');
      const card = await rendererName(page);
      test.skip(card === '' || SOFTWARE.test(card), `no graphics card (drawn by "${card}")`);
      info.annotations.push({ type: 'renderer', description: card });

      await openEditor(page);
      const before = await openPreview(page);
      const after = await run(browser, page);

      const shares = await measure(page, before, after);
      info.annotations.push({ type: 'pixels', description: JSON.stringify(shares) });
      for (const [when, png] of Object.entries({ before, after })) {
        await info.attach(when, { body: png, contentType: 'image/png' });
        if (SHOTS !== undefined) writeFileSync(`${SHOTS}/${file}-${when}.png`, png);
      }
      expect(shares.black, 'near-black pixels').toBeLessThan(shares.blackBefore + 0.01);
      expect(shares.changed, 'pixels that changed').toBeLessThan(0.01);
    } finally {
      await browser.close();
    }
  });
}
