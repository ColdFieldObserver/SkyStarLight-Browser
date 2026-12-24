import { resolve } from 'node:path';
import { defineConfig } from 'electron-vite';
import react from '@vitejs/plugin-react';

const sharedAlias = {
  '@shared': resolve(__dirname, 'src/shared'),
  '@': resolve(__dirname, 'src/renderer'),
};

const pageEntries = [
  'newtab',
  'settings',
  'history',
  'bookmarks',
  'downloads',
  'extensions',
  'passwords',
  'privacy',
  'theme',
  'engines',
  'about',
  'shortcuts',
  'error',
];

export default defineConfig({
  main: {
    resolve: { alias: sharedAlias },
    build: {
      rollupOptions: {
        input: { index: resolve(__dirname, 'src/main/index.ts') },
      },
    },
  },
  preload: {
    resolve: { alias: sharedAlias },
    build: {
      rollupOptions: {
        input: {
          shell: resolve(__dirname, 'src/preload/shell.ts'),
          panel: resolve(__dirname, 'src/preload/panel.ts'),
          page: resolve(__dirname, 'src/preload/page.ts'),
        },
        output: { entryFileNames: '[name].js' },
      },
    },
  },
  renderer: {
    root: resolve(__dirname, 'src/renderer'),
    base: '/',
    resolve: { alias: sharedAlias },
    plugins: [react()],
    server: {
      port: 5173,
      strictPort: true,
      hmr: { host: 'localhost', port: 5173, protocol: 'ws' },
    },
    build: {
      rollupOptions: {
        input: {
          shell: resolve(__dirname, 'src/renderer/shell/index.html'),
          panel: resolve(__dirname, 'src/renderer/panel/index.html'),
          'bookmark-dialog': resolve(__dirname, 'src/renderer/bookmark/index.html'),
          ...Object.fromEntries(
            pageEntries.map((name) => [
              name,
              resolve(__dirname, `src/renderer/pages/${name}.html`),
            ]),
          ),
        },
      },
    },
  },
});
