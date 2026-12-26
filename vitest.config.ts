import { defineConfig } from 'vitest/config';

// Unit tests only (src/**/*.test.ts). Browser end-to-end tests live elsewhere and run with their own tool.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.test.ts', 'src/test/**'],
      reporter: ['text', 'html'],
      experimentalAstAwareRemapping: true,
    },
  },
});
