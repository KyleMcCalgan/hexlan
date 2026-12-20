import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

// Vite requires a default export for its config file.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const target = mode === 'android' ? 'android' : 'web';
  return {
    // GitHub Pages serves under a sub-path (see docs/07-platforms-and-distribution/github-pages-deployment.md).
    // Set VITE_BASE at build time; relative paths keep the Android build and local previews working.
    base: env.VITE_BASE ?? './',
    plugins: [react(), tailwindcss()],
    define: { __BUILD_TARGET__: JSON.stringify(target) },
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    build: { outDir: target === 'android' ? 'dist-android' : 'dist', sourcemap: true },
    test: {
      environment: 'node',
      include: ['src/**/*.test.{ts,tsx}', 'tests/**/*.test.ts', 'tools/**/*.test.ts'],
    },
  };
});
