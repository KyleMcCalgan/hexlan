import { defineConfig } from 'vite';

// Vite requires a default export for its config file.
export default defineConfig({
  base: './',
  build: { target: 'es2022', sourcemap: false },
});
