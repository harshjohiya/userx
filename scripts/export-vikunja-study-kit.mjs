// Export the provisional generic-core study kit from an authorized full checkout.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lstatSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const root = resolve('studies/vikunja-cb');
const artifacts = resolve('.artifacts');
const output = join(artifacts, 'userx-vikunja-cb-participant-kit');
const classifier = {
  revision: '80541f42557bd1fd74b7ea47a7a08303614289e9',
  source: 'packages/outcome-core/src/index.ts',
  gitBlob: 'ae25ffeb6979b69f6b0e1cfd47fdd367b4b641cc',
  sha256: '36207c60b5ad762666affb4489e187cf902817acb4c4e678d8a59109e1ee35f3',
  path: 'helper/userx.ts',
};
const participantFiles = [
  '.gitignore',
  'README.md',
  'observation-sheet.md',
  'playwright.study.config.ts',
  'docker-compose.study.yml',
  'package.json',
  'package-lock.json',
  'tests/participant-c.spec.ts',
  'tests/participant-b.spec.ts',
];
const digest = value => createHash('sha256').update(value).digest('hex');
const git = (...args) => execFileSync('git', args);
const canonicalText = buffer => buffer.toString('utf8').replaceAll('\r\n', '\n');

function checkFileTree(directory, paths) {
  if (!lstatSync(directory).isDirectory()) throw new Error(`Expected a real directory: ${directory}`);
  const expected = new Set(paths);
  const directories = new Set(paths.map(path => dirname(path).replaceAll('\\', '/')));
  function walk(current, prefix = '') {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const path = prefix + entry.name;
      if (entry.isDirectory() && directories.has(path)) {
        walk(join(current, entry.name), path + '/');
      } else if (!entry.isFile() || !expected.delete(path)) {
        throw new Error(`Unexpected file, directory or symlink: ${path}`);
      }
    }
  }
  walk(directory);
  if (expected.size) throw new Error(`Missing approved files: ${[...expected].join(', ')}`);
}

function readRegularFile(path) {
  const absolute = resolve(path);
  for (let parent = dirname(absolute); parent !== dirname(parent); parent = dirname(parent)) {
    if (!lstatSync(parent).isDirectory()) throw new Error(`Expected a real directory: ${parent}`);
  }
  if (!lstatSync(absolute).isFile()) throw new Error(`Expected a regular file: ${path}`);
  return readFileSync(absolute);
}

const [option, ...extra] = process.argv.slice(2);
if ((option && option !== '--verify') || extra.length) throw new Error('Usage: export-vikunja-study-kit.mjs [--verify]');
checkFileTree(root, participantFiles);
const contents = new Map(participantFiles.map(path => [path, Buffer.from(canonicalText(readRegularFile(join(root, path))))]));
const read = path => canonicalText(contents.get(path));
const pkg = JSON.parse(read('package.json'));
const lock = JSON.parse(read('package-lock.json')).packages[''];
if (!pkg.private || pkg.engines?.node !== '>=24' || pkg.name !== lock.name ||
    Object.keys(pkg.devDependencies).length !== Object.keys(lock.devDependencies).length ||
    Object.entries(pkg.devDependencies).some(([name, version]) => lock.devDependencies[name] !== version)) {
  throw new Error('Participant package and lockfile mismatch');
}

const pinnedSource = `${classifier.revision}:${classifier.source}`;
const source = git('show', pinnedSource);
if (git('ls-tree', classifier.revision, '--', classifier.source).toString().trim() !==
    `100644 blob ${classifier.gitBlob}\t${classifier.source}` || digest(source) !== classifier.sha256 ||
    canonicalText(readRegularFile(classifier.source)) !== source.toString('utf8')) {
  throw new Error('Classifier has drifted from the pinned Git source');
}
contents.set(classifier.path, source);

// Exact executable starter bodies prevent an allowlisted spec from carrying a solution.
for (const arm of ['b', 'c']) {
  const helper = arm === 'b';
  const importCore = helper ? "import { classifyOutcome } from '../helper/userx.ts';\n" : '';
  const call = helper ? '  void classifyOutcome;\n' : '';
  const exercise = helper ? 'evidence-based helper' : 'native Playwright';
  const starter = `import { test } from '@playwright/test';\n${importCore}\n` +
    `test('${arm.toUpperCase()}: participant-implemented business outcome check', async () => {\n${call}` +
    `  throw new Error('UNIMPLEMENTED: write the ${exercise} outcome check during the timed study');\n});\n`;
  if (read(`tests/participant-${arm}.spec.ts`) !== starter) throw new Error(`Unexpected participant starter: ${arm}`);
}

const compose = read('docker-compose.study.yml');
for (const invariant of ['127.0.0.1:3456:3456', 'vikunja/vikunja:2.8.0', 'VIKUNJA_STUDY_SECRET:?',
  '/db:uid=1000,gid=1000,mode=0700', '/app/vikunja/files:uid=1000,gid=1000,mode=0700']) {
  if (!compose.includes(invariant)) throw new Error('Missing study Compose prerequisite: ' + invariant);
}

const manifest = {
  studyVersion: 'generic-core-cb-v1',
  sourceCommit: git('rev-parse', 'HEAD').toString().trim(),
  createdFrom: 'studies/vikunja-cb',
  participantSourcesMatchCommit: participantFiles.every(path => {
    const trackedSource = git('show', 'HEAD:studies/vikunja-cb/' + path);
    return canonicalText(trackedSource) === read(path);
  }),
  classifier,
  historicalKitCommit: '80541f42557bd1fd74b7ea47a7a08303614289e9',
  participantCount: 0,
  developerMinutesMeasured: null,
  humanResults: 'NOT CONDUCTED',
  sharing: 'Maintainer-authorized restricted distribution only',
  approvedFiles: [...contents].map(([path, value]) => ({ path, sha256: digest(value) })),
};
contents.set('manifest.json', Buffer.from(JSON.stringify(manifest, null, 2) + '\n'));

mkdirSync(artifacts, { recursive: true });
if (!lstatSync(artifacts).isDirectory()) throw new Error('Expected a real artifacts directory');
if (option !== '--verify') {
  const previous = lstatSync(output, { throwIfNoEntry: false });
  if (previous && !previous.isDirectory()) throw new Error('Expected a real output directory');
  rmSync(output, { recursive: true, force: true });
  for (const [path, value] of contents) {
    const target = join(output, path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, value);
  }
}
checkFileTree(output, [...contents.keys()]);
for (const [path, value] of contents) {
  if (!readRegularFile(join(output, path)).equals(value)) throw new Error(`Export content mismatch: ${path}`);
}
console.log(`Verified ${contents.size - 1} approved files plus manifest at ${output}`);
