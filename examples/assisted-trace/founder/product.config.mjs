import { fileURLToPath } from 'node:url';
import original from './playwright.config.mjs';

export default { ...original, testMatch: 'product.spec.mjs',
  outputDir: fileURLToPath(new URL('../../../.artifacts/founder-evaluation/runtime/playwright-local-product-output', import.meta.url)),
  use: { ...original.use, viewport: { width: 1440, height: 1000 } },
};
