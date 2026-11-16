import { defineConfig, devices } from '@playwright/test';

const baseURL = 'http://127.0.0.1:4178';

export default defineConfig({
  testDir: './tests/helper-experiment',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 20_000,
  expect: { timeout: 3_000 },
  reporter: [
    ['list'],
    ['json', { outputFile: 'test-results/helper-experiment.json' }],
  ],
  outputDir: 'test-results/helper-artifacts',
  use: { ...devices['Desktop Chrome'], baseURL, screenshot: 'only-on-failure', trace: 'on' },
  webServer: {
    command: 'npm run demo',
    url: `${baseURL}/health`,
    reuseExistingServer: false,
    timeout: 15_000,
  },
});
