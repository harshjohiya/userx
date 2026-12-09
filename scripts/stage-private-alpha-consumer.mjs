import { copyFileSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Reuse the source preview's tests with direct package imports in a clean project.
const preview = fileURLToPath(new URL('../examples/developer-preview/', import.meta.url));
const consumer = mkdtempSync(join(tmpdir(), 'userx-private-consumer-'));
for (const file of ['fixture.ts', 'package-lock.json', 'playwright.config.ts', 'tsconfig.json']) {
  copyFileSync(join(preview, file), join(consumer, file));
}
for (const file of ['authoring.ts', 'consumer.spec.ts']) {
  const source = readFileSync(join(preview, file), 'utf8');
  const parts = source.split("'./vendor/userx.ts'");
  if (parts.length !== 2) throw new Error('Expected exactly one pinned-core import in ' + file);
  writeFileSync(join(consumer, file), parts.join("'@userx/outcome-core'"));
}
const evidenceAuthoring = new URL('../tests/outcome-core/evidence-authoring.ts', import.meta.url);
const evidence = readFileSync(evidenceAuthoring, 'utf8').replace(
  "'../../packages/outcome-core/src/public.js'", "'@userx/outcome-core'",
);
writeFileSync(join(consumer, 'evidence-authoring.ts'), evidence);
const manifest = JSON.parse(readFileSync(join(preview, 'package.json'), 'utf8'));
delete manifest.scripts['import:core'];
writeFileSync(join(consumer, 'package.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(consumer);
