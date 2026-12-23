// Tiny static server for the e2e tests. Serves a built copy of the app under /hexlan/ (like
// GitHub Pages: a sub-path, no SPA fallback, 404 elsewhere), and lets a test switch which build
// is live so the two-build update flow can be exercised.
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';

const PORT = Number(process.env.E2E_PORT ?? 4173);
const BASE = '/hexlan/';
const ROOT = process.env.E2E_ROOT ?? '.e2e';
let current = 'v1';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.webmanifest': 'application/manifest+json',
  '.json': 'application/json',
  '.wasm': 'application/wasm',
  '.map': 'application/json',
};

createServer((req, res) => {
  const url = new URL(req.url ?? '/', `http://localhost:${PORT}`);
  const switchMatch = /^\/__switch\/(v\d+)$/.exec(url.pathname);
  if (switchMatch?.[1] !== undefined) {
    current = switchMatch[1];
    res.writeHead(200, { 'content-type': 'text/plain' }).end(current);
    return;
  }
  if (url.pathname === '/__ping') {
    res.writeHead(200).end('ok');
    return;
  }
  if (!url.pathname.startsWith(BASE)) {
    res.writeHead(404).end('not found (outside the base path)');
    return;
  }
  const relative = normalize(decodeURIComponent(url.pathname.slice(BASE.length)) || 'index.html');
  let file = join(ROOT, current, relative);
  if (!file.startsWith(join(ROOT, current))) {
    res.writeHead(403).end();
    return;
  }
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!existsSync(file)) {
    res.writeHead(404).end('not found');
    return;
  }
  res.writeHead(200, {
    'content-type': MIME[extname(file)] ?? 'application/octet-stream',
    'cache-control': 'no-cache',
  });
  createReadStream(file).pipe(res);
}).listen(PORT, () => {
  console.log(`e2e static server on http://localhost:${PORT}${BASE} (serving ${current})`);
});
