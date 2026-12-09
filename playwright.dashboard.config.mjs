import { defineConfig } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const port = Number(process.env.USERX_DASHBOARD_TEST_PORT ?? 4179);
if (!Number.isInteger(port) || port < 1 || port > 65_535) throw new Error('INVALID_TEST_PORT');
const baseURL = `http://127.0.0.1:${port}`;
const realApp = process.env.USERX_VIKUNJA_FIXTURE === '1';

export default defineConfig({
  testDir: './tests/local-dashboard',
  workers: 1,
  use: { baseURL, viewport: { width: 1440, height: 900 } },
  ...(realApp ? { testMatch: 'vikunja-onboarding.spec.mjs' } : { webServer: {
    command: `node node_modules/vite/bin/vite.js --host 127.0.0.1 --port ${port} --strictPort`,
    cwd: fileURLToPath(new URL('./apps/local-dashboard/', import.meta.url)),
    url: baseURL,
    timeout: 45_000,
    reuseExistingServer: false,
  } }),
});
