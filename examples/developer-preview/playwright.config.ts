import { defineConfig } from '@playwright/test';
export default defineConfig({
  testMatch: 'consumer.spec.ts',
  workers: 1,
  reporter: 'list',
  use: { trace: 'off', screenshot: 'off', video: 'off' },
});
