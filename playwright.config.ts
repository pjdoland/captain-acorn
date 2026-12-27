import { defineConfig, devices } from '@playwright/test';

const PORT = 4180;
const CI = !!process.env.CI;

/**
 * End-to-end tests that play the real game in headless Chromium. The dev server runs on its own port
 * (not 5173) so it never collides with a dev server that is already open.
 */
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: CI,
  retries: 0,
  workers: CI ? 2 : 4,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: CI ? [['list'], ['html', { open: 'never' }]] : [['list']],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      testIgnore: /touch\.spec\.ts/,
      use: { ...devices['Desktop Chrome'], viewport: { width: 960, height: 540 } },
    },
    {
      name: 'mobile-touch',
      testMatch: /touch\.spec\.ts/,
      use: { ...devices['Pixel 7 landscape'] },
    },
  ],
  webServer: {
    command: `npx vite --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !CI,
    timeout: 120_000,
  },
});
