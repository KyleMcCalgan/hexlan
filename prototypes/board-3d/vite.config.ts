import { defineConfig } from 'vite';

// Vite requires a default export for its config file.
export default defineConfig({
  base: './',
  // The renderer and its models live in the app (src/board3d); three.js comes from the root node_modules.
  server: { fs: { allow: ['../..'] } },
  build: { target: 'es2022', sourcemap: false },
});
