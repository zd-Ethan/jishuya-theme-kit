import { fileURLToPath, URL } from 'node:url';

import { defineConfig } from 'vite';
import dts from 'vite-plugin-dts';

export default defineConfig({
  plugins: [
    dts({
      entryRoot: 'src',
      include: ['src'],
      insertTypesEntry: false,
      tsconfigPath: './tsconfig.json',
    }),
  ],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    lib: {
      entry: {
        index: fileURLToPath(new URL('./src/index.ts', import.meta.url)),
        arco: fileURLToPath(new URL('./src/arco.ts', import.meta.url)),
        naive: fileURLToPath(new URL('./src/naive.ts', import.meta.url)),
        vxe: fileURLToPath(new URL('./src/vxe.ts', import.meta.url)),
        runtime: fileURLToPath(new URL('./src/runtime.ts', import.meta.url)),
        config: fileURLToPath(new URL('./src/config.ts', import.meta.url)),
        cli: fileURLToPath(new URL('./src/cli.ts', import.meta.url)),
      },
      formats: ['es'],
      fileName: (_format, entryName) => `${entryName}.js`,
    },
    rollupOptions: {
      external: (id) =>
        id.startsWith('node:') ||
        [
          '@arco-design/web-vue',
          'naive-ui',
          'tsx/esm/api',
          'vue',
          'vxe-pc-ui',
          'vxe-table',
        ].includes(id),
    },
  },
});
