/// <reference types="vitest/config" />
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: { chunkSizeWarningLimit: 2000 },
  // Unit tests only; the Playwright suite in e2e/ runs separately (npm run test:e2e).
  test: { include: ['src/**/*.test.ts'] },
});
