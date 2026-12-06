import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

const revision = '80541f42557bd1fd74b7ea47a7a08303614289e9';
const source = 'packages/outcome-core/src/index.ts';
const [checkout, ...extra] = process.argv.slice(2);
if (!checkout || extra.length) {
  throw new Error('Usage: npm run import:core -- <authorized UserX checkout>');
}

const contents = execFileSync('git', ['-C', checkout, 'show', revision + ':' + source]);
const vendor = new URL('./vendor/', import.meta.url);
mkdirSync(vendor, { recursive: true });
writeFileSync(new URL('userx.ts', vendor), contents);
console.log('Imported UserX outcome core at ' + revision);
