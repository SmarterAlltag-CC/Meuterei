import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
// @ts-expect-error reines JS-Skript ohne Typen
import { appVersion } from './scripts/version.mjs';

const v = appVersion() as { version: string; build: number; commit: string; label: string };

export default defineConfig({
  root: 'src/client',
  publicDir: 'public',
  plugins: [
    preact(),
    {
      // Der Server liefert sie unter /api/version aus. Die APK vergleicht damit ihre eigene
      // Build-Nummer und zeigt an, wenn es eine neuere Version gibt.
      name: 'meuterei-version',
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify(v) });
      },
    },
  ],
  define: { __APP_VERSION__: JSON.stringify(v) },
  build: { outDir: '../../dist', emptyOutDir: true, target: 'es2020' },
  server: {
    proxy: { '/api': { target: 'http://127.0.0.1:8787', ws: true } },
  },
});
