import { fileURLToPath, URL } from 'node:url';

import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [vue()],
  publicDir: fileURLToPath(new URL('../../public', import.meta.url)),
  resolve: {
    alias: [
      {
        find: '@',
        replacement: fileURLToPath(new URL('./src', import.meta.url)),
      },
      {
        find: /^@jishuya-ui\/theme-kit\/(.+)$/,
        replacement: fileURLToPath(new URL('../../packages/theme-kit/src/$1.ts', import.meta.url)),
      },
      {
        find: '@jishuya-ui/theme-kit',
        replacement: fileURLToPath(new URL('../../packages/theme-kit/src/index.ts', import.meta.url)),
      },
    ],
  },
  build: {
    outDir: fileURLToPath(new URL('../../dist/studio', import.meta.url)),
    emptyOutDir: true,
    rollupOptions: {
      input: {
        studio: fileURLToPath(new URL('./index.html', import.meta.url)),
        preview: fileURLToPath(new URL('./preview.html', import.meta.url)),
      },
    },
  },
});
