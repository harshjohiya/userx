// Export a restricted-access participant kit WITHOUT completed research
// solutions, credentials, traces, reports or real participant data.
// Zero human sessions are performed by this script.
import { readdirSync, readFileSync, writeFileSync, mkdirSync, rmSync, copyFileSync } from 'node:fs';
import { join, relative, resolve, dirname, sep } from 'node:path';
import { createHash } from 'node:crypto';

const root = resolve('studies/vikunja-cb');
const output = resolve('.artifacts/userx-vikunja-cb-participant-kit');
const files = [
  '.gitignore',
  'README.md',
  'observation-sheet.md',
  'playwright.study.config.ts',
  'docker-compose.study.yml',
  'package.json',
  'package-lock.json',
  'helper/classify-outcome.ts',
  'tests/participant-c.spec.ts',
  'tests/participant-b.spec.ts',
];
const digest = value => createHash('sha256').update(value).digest('hex');
const expected = new Set(files);
function walk(path) {
  return readdirSync(path, { withFileTypes: true }).flatMap(entry => {
    const full = join(path, entry.name);
    if (entry.isSymbolicLink()) throw new Error('Unexpected symlink in participant kit');
    if (entry.isDirectory()) return walk(full);
    if (!entry.isFile()) throw new Error('Unexpected non-file in participant kit');
    return [relative(root, full).split(sep).join('/')];
  });
}
const actual = walk(root);
if (actual.length !== files.length || actual.some(file => !expected.has(file))) {
  throw new Error('Study kit files do not match strict allowlist: '+JSON.stringify(actual));
}
const read = file => readFileSync(join(root, file), 'utf8');
const pkg = JSON.parse(read('package.json'));
const lock = JSON.parse(read('package-lock.json'));
if (!pkg.private || pkg.engines?.node !== '>=24' ||
    pkg.devDependencies?.['@playwright/test'] !== lock.packages[''].devDependencies['@playwright/test'] ||
    pkg.devDependencies?.typescript !== lock.packages[''].devDependencies.typescript ||
    pkg.name !== lock.packages[''].name) throw new Error('Package and lockfile mismatch');
if (read('helper/classify-outcome.ts') !==
    readFileSync('experiments/outcome-helper/classify-outcome.ts', 'utf8')) {
  throw new Error('Classifier has drifted away from reviewed research implementation');
}
for (const file of ['tests/participant-c.spec.ts','tests/participant-b.spec.ts']) {
  const source = read(file);
  if (!source.includes('UNIMPLEMENTED:') || source.includes('createThroughBrowser') ||
      source.includes('observeVikunja') || source.includes('seedControlledFault')) {
    throw new Error('Participant starter unexpectedly includes completed solution: '+file);
  }
}
const compose = read('docker-compose.study.yml');
if (!compose.includes('127.0.0.1:3456:3456') ||
    !compose.includes('vikunja/vikunja:2.8.0') ||
    !compose.includes('VIKUNJA_STUDY_SECRET:?') ||
    !compose.includes('/db') ||
    !compose.includes('/app/vikunja/files')) throw new Error('Unsafe or incomplete study compose config');
const README=read('README.md');
if (!README.includes('NOT the UserX product') || !README.includes('UNIMPLEMENTED')) {
  throw new Error('Participant task disclosure missing');
}
// Ensure a clean snapshot: stale files or reports must never hitch a ride.
rmSync(output, { recursive: true, force: true });
mkdirSync(output, { recursive: true });
const manifest = {
  purpose: 'disposable local unimplemented participant authoring study',
  sourceCommit: process.env.GITHUB_SHA || 'local-uncommitted-revision',
  createdFrom: 'studies/vikunja-cb',
  participantCount: 0,
  developerMinutesMeasured: null,
  humanResults: 'NOT CONDUCTED',
  sharing: 'maintainer-authorized, restricted only; no GitHub account access granted',
  approvedFiles: files.map(file => ({ path: file, sha256: digest(readFileSync(join(root,file))) })),
};
for(const file of files){
  const target=join(output,file);
  mkdirSync(dirname(target),{recursive:true});
  copyFileSync(join(root,file),target);
}
writeFileSync(join(output,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
if (walk(output).length !== files.length+1) throw new Error('Export content unexpected');
console.log('Participant kit exported: '+output);
console.log('Allowed files: '+files.length+' plus manifest; no completed research adapter/specs, secrets or participant outcomes.');
console.log('This export validates structure ONLY; no actual developer participation occurred.');
