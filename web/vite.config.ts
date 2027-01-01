import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

const platform = resolve(import.meta.dirname, 'demo/platform.ts');

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  server: { proxy: { '/api': `http://localhost:${process.env.PORT ?? 3000}` } },
  // The demo has no server: the server code runs in the browser, on stand-ins for NestJS and Node.
  ...(mode === 'demo' && {
    build: { outDir: 'dist-demo' },
    define: { 'process.env': { GEARCHECK_DB: ':memory:' } },
    optimizeDeps: { exclude: ['@sqlite.org/sqlite-wasm'] },
    resolve: {
      alias: [
        { find: /^(@nestjs\/common|node:.*)$/, replacement: platform },
        { find: 'csv-parse/sync', replacement: 'csv-parse/browser/esm/sync' },
      ],
    },
  }),
}));
