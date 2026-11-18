import { defineConfig, devices } from '@playwright/test';

const baseURL = 'http://127.0.0.1:4178';
export default defineConfig({
  testDir: './tests/outcome-core',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 25_000,
  expect: { timeout: 5_000 },
  reporter: [['list']],
  outputDir: 'test-results/outcome-core',
  use: { ...devices['Desktop Chrome'], baseURL, screenshot: 'off', trace: 'off' },
  webServer: {
    command: 'npm run demo',
    url: baseURL + '/health',
    reuseExistingServer: false,
    timeout: 15_000,
  },
});
