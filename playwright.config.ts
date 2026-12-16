import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests run against the production build:
 *   - the app served by the same server as the Docker image (port 4173)
 *   - the demo build under /palpanote/ without security headers, emulating
 *     GitHub Pages (port 4174)
 * Build first: `npm run build && npm run build:demo` (done by `npm run test:e2e`).
 */
export default defineConfig({
  testDir: 'e2e',
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : 4,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://localhost:4173',
    trace: 'off',
    acceptDownloads: true,
    locale: 'da-DK',
    timezoneId: 'Europe/Copenhagen',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
  webServer: [
    {
      command: 'node server/start.mjs',
      env: { PORT: '4173', BRAND_DIR: './no-brand-mounted' },
      url: 'http://localhost:4173/healthz',
      reuseExistingServer: false, // always test the build just made
    },
    {
      command: 'node e2e/static-server.mjs dist-demo 4174 /palpanote/ --plain',
      url: 'http://localhost:4174/palpanote/',
      reuseExistingServer: false, // always test the build just made
    },
  ],
});
