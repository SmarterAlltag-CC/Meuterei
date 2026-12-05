import { defineConfig } from 'vitest/config';

// Eigene Konfiguration, weil vite.config.ts als Wurzel src/client setzt.
export default defineConfig({
  test: { root: '.', include: ['src/**/*.test.ts'] },
});
