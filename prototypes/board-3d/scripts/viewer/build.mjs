// Builds the two pilot viewers as single HTML files that open with a double click (no server, no network):
//   node scripts/viewer/build.mjs   ->  build/pilot/view/tiles.html and board.html
// Models come from src/board3d/models, reference sheets from references/ (not in the repository; left out if missing).
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const models = join(root, '..', '..', 'src', 'board3d', 'models');
const out = join(root, 'build', 'pilot', 'view');
const base64 = (path, type) => `data:${type};base64,${readFileSync(path).toString('base64')}`;

const files = {};
for (const group of ['terrain', 'tokens', 'pieces', 'harbour']) {
  for (const f of readdirSync(join(models, group)).filter((n) => n.endsWith('.glb'))) {
    files[`assets/${group}/${f}`] = base64(join(models, group, f), 'model/gltf-binary');
  }
}
const references = {};
const sheets = { numbers: 'number', house: 'house', city: 'city', road: 'road', robber: 'robber', ports: 'port' };
for (const name of ['timber', 'fleece', 'grain', 'clay', 'stone', 'barren', ...Object.keys(sheets)]) {
  const file = ['png', 'jpeg', 'jpg'].map((ext) => join(root, 'references', `${sheets[name] ?? name}.${ext}`)).find((f) => existsSync(f));
  if (file) references[name] = base64(file, file.endsWith('.png') ? 'image/png' : 'image/jpeg');
}

async function bundle(entry) {
  const id = '\0viewer-entry';
  const result = await build({
    root, configFile: false, logLevel: 'warn', publicDir: false,
    plugins: [{
      name: 'viewer-entry',
      resolveId: (s) => (s === 'viewer-entry' ? id : null),
      // three's loaders ask this manager for every URL, so the embedded files stand in for the network
      load: (s) => (s === id ? `import { DefaultLoadingManager } from 'three';
DefaultLoadingManager.setURLModifier((u) => globalThis.__files[u] ?? u);
await import(${JSON.stringify(join(root, 'viewer', entry).replaceAll('\\', '/'))});` : null),
    }],
    build: { write: false, target: 'es2022', modulePreload: false, rollupOptions: { input: 'viewer-entry', output: { format: 'es', codeSplitting: false } } },
  });
  const chunks = [result].flat().flatMap((r) => r.output).filter((o) => o.type === 'chunk');
  if (chunks.length !== 1) throw new Error(`expected one chunk, got ${chunks.length}`);
  return chunks[0].code;
}

const css = readFileSync(join(root, 'viewer', 'ui.css'), 'utf8');
const safe = (s) => s.replaceAll('</script', '<\\/script');
function page(title, body, data, code) {
  return `<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>${title}</title><style>${css}</style></head>
<body><canvas id="view"></canvas>${body}<script>${data}</script><script type="module">${safe(code)}</script></body></html>\n`;
}

mkdirSync(out, { recursive: true });
const [tiles, board] = await Promise.all([bundle('tiles.ts'), bundle('board.ts')]);
const embedded = `globalThis.__files=${JSON.stringify(files)};`;
writeFileSync(join(out, 'tiles.html'), page('Tile viewer', '<nav class="bar top" id="menu" aria-label="Tiles"></nav><img id="reference" hidden alt=""><div class="bar bottom" id="tools"></div>', `${embedded}globalThis.__references=${JSON.stringify(references)};`, tiles));
writeFileSync(join(out, 'board.html'), page('Board viewer', '<div class="bar bottom" id="tools"></div>', embedded, board));
console.log(`wrote ${join(out, 'tiles.html')} and board.html`);
