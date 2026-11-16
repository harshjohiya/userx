import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/real-app-vikunja',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 90_000,
  expect: { timeout: 20_000 },
  reporter: [
    ['list'],
    ['json', { outputFile: process.env.VIKUNJA_PILOT_REPORT ?? 'test-results/vikunja-pilot-unverified.json' }],
  ],
  outputDir: 'test-results/vikunja-artifacts',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: 'http://127.0.0.1:3456',
    screenshot: 'off',
    trace: 'off',
  },
});
