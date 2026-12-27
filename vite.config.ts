import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { loadEnv, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';
import { BRAND } from './src/brand/brand';

function appVersion(): string {
  const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
    version: string;
  };
  return pkg.version;
}

/** Short commit of the build. HEXLAN_COMMIT overrides it (used by the two-build update test). */
function commit(): string {
  const override = process.env.HEXLAN_COMMIT;
  if (override !== undefined && override !== '') return override;
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim();
  } catch {
    return 'dev';
  }
}

// GitHub Pages cannot send headers, so the policy is a meta tag (docs/07-platforms-and-distribution/pwa-overview.md).
// 'wasm-unsafe-eval' is for the bundled QR decoder (Phase 2). Production builds only: the dev server needs inline scripts.
const csp = (relay: string) =>
  [
    "default-src 'self'",
    "script-src 'self' 'wasm-unsafe-eval'",
    "style-src 'self'",
    "img-src 'self' data:",
    `connect-src 'self'${relay === '' ? '' : ` ${new URL(relay).origin}`}`,
    "worker-src 'self'",
    "manifest-src 'self'",
    "media-src 'self' blob:",
    "base-uri 'self'",
    "form-action 'none'",
  ].join('; ');

function htmlPlugin(relay: string): Plugin {
  return {
    name: 'hexlan-html',
    transformIndexHtml: {
      order: 'post',
      handler(rawHtml, ctx) {
        // Brand strings come from src/brand only (ADR-009).
        const html = rawHtml
          .replaceAll('__BRAND_NAME__', BRAND.name)
          .replaceAll('__BRAND_SHORT_NAME__', BRAND.shortName)
          .replaceAll('__BRAND_THEME_COLOR__', BRAND.themeColor);
        if (ctx.server !== undefined) return html;
        return html.replace(
          '<meta charset="UTF-8" />',
          `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${csp(relay)}" />`,
        );
      },
    },
  };
}

// Vite requires a default export for its config file.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  // Where online play goes (ADR-014), `wss://...`. Without it the app has none.
  const relay = env.VITE_RELAY_URL ?? '';
  const target = mode === 'android' ? 'android' : 'web';
  return {
    // GitHub Pages serves under a sub-path (docs/07-platforms-and-distribution/github-pages-deployment.md).
    // Set VITE_BASE at build time; relative paths keep the Android build and local previews working.
    base: env.VITE_BASE ?? './',
    plugins: [
      react(),
      tailwindcss(),
      htmlPlugin(relay),
      VitePWA({
        // The Android build never registers a service worker (ADR-005, D-023).
        disable: target === 'android',
        registerType: 'prompt',
        injectRegister: false,
        // Otherwise every icon of the manifest is precached whatever globIgnores says.
        includeManifestIcons: false,
        manifest: {
          id: BRAND.manifestId,
          name: BRAND.name,
          short_name: BRAND.shortName,
          description: BRAND.tagline,
          start_url: './',
          scope: './',
          display: 'standalone',
          orientation: 'any',
          background_color: BRAND.backgroundColor,
          theme_color: BRAND.themeColor,
          icons: [
            { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
            { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
            {
              src: 'icons/icon-maskable-512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,wasm,woff2,glb,mp3,webp}'],
          // These icons are used by the phone's installer alone, which is online then: not the app's to keep.
          globIgnores: [
            'icons/icon-512.png',
            'icons/icon-maskable-512.png',
            'icons/icon-192.png',
            'icons/apple-touch-icon-180.png',
          ],
          navigateFallback: 'index.html',
          cleanupOutdatedCaches: true,
        },
        devOptions: { enabled: false },
      }),
    ],
    define: {
      __BUILD_TARGET__: JSON.stringify(target),
      __APP_VERSION__: JSON.stringify(appVersion()),
      __COMMIT__: JSON.stringify(commit()),
      __RELAY_URL__: JSON.stringify(relay),
    },
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    build: {
      outDir: target === 'android' ? 'dist-android' : 'dist',
      // Source maps are kept out of what is served (docs: pwa-overview); CI stores them as artefacts.
      sourcemap: 'hidden',
    },
    test: {
      environment: 'node',
      // The on-disk transform cache went stale between runs on Windows ("Cannot read properties of undefined (reading 'config')" at the first describe). Tests are fast enough without it.
      fsModuleCache: false,
      cache: false,
      // The property and size tests play whole random games; a busy machine needs more than the 5 s default.
      testTimeout: 60_000,
      include: ['src/**/*.test.{ts,tsx}', 'tests/**/*.test.ts', 'tools/**/*.test.ts'],
    },
  };
});
