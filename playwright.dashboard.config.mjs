import { defineConfig } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const baseURL = 'http://127.0.0.1:4179';

export default defineConfig({
  testDir: './tests/local-dashboard',
  workers: 1,
  use: { baseURL, viewport: { width: 1440, height: 900 } },
  webServer: {
    command: 'npm run dev',
    cwd: fileURLToPath(new URL('./apps/local-dashboard/', import.meta.url)),
    url: baseURL,
    timeout: 45_000,
    reuseExistingServer: false,
  },
});
