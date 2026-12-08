import { defineConfig } from '@playwright/test';
import study from './studies/vikunja-cb/playwright.study.config.ts';

export default defineConfig({
  ...study,
  testDir: './tests/vikunja-study',
  outputDir: './test-results/vikunja-study-rehearsal',
});
