/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { narrationBuild } from './scripts/narration-build';
import pkg from './package.json';

// The website and itch.io build share the game and use different branding.
export default defineConfig({
  plugins: [react(), narrationBuild(), {
    name: 'product-name',
    transformIndexHtml(html) {
      const itch = process.env.VITE_DIST_TARGET === 'itch' || process.env.VITE_ITCH_BUILD === 'true';
      return itch
        ? html.replaceAll('Bible Memory | Lucas Academy', 'Bible Sequence · Lucas Academy').replaceAll('Bible Memory', 'Bible Sequence')
        : html;
    },
  }],
  define: {
    // package.json is the single source of the version number.
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  base: '/',
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
});
