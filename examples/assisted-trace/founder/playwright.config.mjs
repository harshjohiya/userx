import { fileURLToPath } from 'node:url';
import { defineConfig } from '@playwright/test';

const fixture = fileURLToPath(new URL('.', import.meta.url));
const privateRoot = new URL('../../../.artifacts/founder-evaluation/', import.meta.url);
const api = 'http://127.0.0.1:18771';
const ui = 'http://localhost:5173';

export default defineConfig({
  testMatch: 'trace.spec.mjs',
  outputDir: fileURLToPath(new URL('runtime/playwright-assisted-output', privateRoot)),
  reporter: 'line',
  workers: 1,
  timeout: 120_000,
  use: { trace: 'off', screenshot: 'off', video: 'off' },
  webServer: [
    {
      command: `"${process.env.TRACE_FOUNDER_PYTHON}" -m uvicorn fault:app --host 127.0.0.1 --port 18771`,
      cwd: fileURLToPath(privateRoot),
      url: `${api}/health`,
      timeout: 90_000,
      reuseExistingServer: false,
      env: { TRACE_FOUNDER_API: api, PYTHONPATH: fixture, PYTHONUTF8: '1', PYTHONDONTWRITEBYTECODE: '1' },
    },
    {
      command: 'node node_modules/vite/bin/vite.js --host localhost --port 5173 --strictPort',
      cwd: fileURLToPath(new URL('runtime/trace/frontend', privateRoot)),
      url: ui,
      timeout: 45_000,
      reuseExistingServer: false,
      env: { VITE_API_URL: api, VITE_SUPABASE_URL: api, VITE_SUPABASE_ANON_KEY: 'loopback-test-client' },
    },
  ],
});
