// Makes the pictures on the development cards (src/ui/cards/pictures/) with Blender.
//
// Run by hand, only when a scene or a model in src/board3d/models changes: `node tools/make-card-pictures.mjs`, with
// names after it for only some of them. Needs Blender 5.1, found through $BLENDER, the PATH or its usual folder. It is
// never part of a build. The scenes are in card-pictures/scenes.py; another graphics card may change single pixels.
import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { writeModels } from './card-pictures/models.mjs';

const out = fileURLToPath(new URL('../src/ui/cards/pictures/', import.meta.url));
const scenes = fileURLToPath(new URL('card-pictures/scenes.py', import.meta.url));

/** Width in pixels and WebP quality. A large card is up to 170 px wide, a small one 104, both on screens of 3x. */
const PICTURES = {
  knight: [512, 0.9],
  road_building: [512, 0.9],
  year_of_plenty: [512, 0.9],
  monopoly: [512, 0.9],
  victory_point: [512, 0.9],
  back: [512, 0.9],
  'frame-large': [512, 0.9],
  'frame-small': [320, 0.9],
};

function findBlender() {
  const folder = 'C:/Program Files/Blender Foundation';
  const installed = existsSync(folder)
    ? readdirSync(folder)
        .sort()
        .reverse()
        .map((version) => `${folder}/${version}/blender.exe`)
    : [];
  const mac = '/Applications/Blender.app/Contents/MacOS/Blender';
  for (const path of [process.env.BLENDER, 'blender', ...installed, mac])
    if (path !== undefined && spawnSync(path, ['--version']).status === 0) return path;
  throw new Error('Blender was not found. Install it, or set BLENDER to its path.');
}

const asked = process.argv.slice(2);
const names = asked.length > 0 ? asked : Object.keys(PICTURES);
for (const name of names) if (!(name in PICTURES)) throw new Error(`No picture named ${name}.`);
const work = mkdtempSync(join(tmpdir(), 'card-pictures-'));
const browser = await chromium.launch();
try {
  const models = join(work, 'models.json');
  await writeModels(models);
  const args = ['--background', '--factory-startup', '--python-exit-code', '1', '--python', scenes];
  const { status, stdout, stderr } = spawnSync(
    findBlender(),
    [...args, '--', models, work, '1.5', '256', ...names],
    {
      encoding: 'utf8',
      maxBuffer: 1 << 28,
    },
  );
  if (status !== 0) throw new Error(`Blender failed.\n${stdout.slice(-2000)}\n${stderr}`);

  mkdirSync(out, { recursive: true });
  const page = await browser.newPage();
  let total = 0;
  for (const name of names) {
    const [width, quality] = PICTURES[name];
    const png = `data:image/png;base64,${readFileSync(join(work, `${name}.png`), 'base64')}`;
    const webp = await page.evaluate(
      async ([src, w, q]) => {
        const image = new globalThis.Image();
        image.src = src;
        await image.decode();
        const canvas = globalThis.document.createElement('canvas');
        canvas.width = w;
        canvas.height = (w * 3) / 2;
        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
        return canvas.toDataURL('image/webp', q);
      },
      [png, width, quality],
    );
    const bytes = Buffer.from(webp.slice(webp.indexOf(',') + 1), 'base64');
    writeFileSync(`${out}${name}.webp`, bytes);
    total += bytes.length;
    console.log(`${name}.webp ${(bytes.length / 1024).toFixed(1)} KB`);
  }
  console.log(`${names.length} pictures, ${(total / 1024).toFixed(0)} KB`);
} finally {
  await browser.close();
  rmSync(work, { recursive: true, force: true });
}
