import { fileURLToPath } from 'node:url';
import original from './playwright.config.mjs';

const local = 'http://127.0.0.1:4180';
export default { ...original, testMatch: 'product.spec.mjs',
  outputDir: fileURLToPath(new URL('../../../.artifacts/founder-evaluation/runtime/playwright-local-product-output', import.meta.url)),
  use: { ...original.use, baseURL: local, viewport: { width: 1440, height: 1000 } },
  webServer: [...original.webServer, {
    command: 'node packages/local-product/server.mjs', cwd: fileURLToPath(new URL('../../../', import.meta.url)),
    url: local, timeout: 10_000, reuseExistingServer: false,
    env: { USERX_PORT: '4180', USERX_FOUNDER_OBSERVER: process.env.TRACE_FOUNDER_MODE === 'diagnostic' ? 'unavailable' : '',
      USERX_WORKSPACE: fileURLToPath(new URL(`../../../.artifacts/founder-evaluation/runtime/workspace-${process.env.TRACE_FOUNDER_RUN_ID}.json`, import.meta.url)),
      ANTHROPIC_API_KEY: '', USERX_ANTHROPIC_MODEL: '' },
  }],
};
