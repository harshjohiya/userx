import { deepStrictEqual, ok, strictEqual } from 'node:assert';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { constants, copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const source = join(root, 'packages', 'outcome-core');
const output = join(root, '.artifacts', 'private-alpha');
const packageFiles = ['LICENSE', 'README.md', 'dist/evidence.d.ts', 'dist/evidence.js',
  'dist/index.d.ts', 'dist/index.js', 'dist/public.d.ts', 'dist/public.js', 'dist/workflow.d.ts', 'dist/workflow.js'];
const allowed = [...packageFiles, 'package.json'];
const npm = process.env.npm_execpath;
ok(npm, 'Run npm run pack:private-alpha');

const manifest = JSON.parse(readFileSync(join(source, 'package.json'), 'utf8'));
deepStrictEqual(Object.keys(manifest).sort(), [
  'description', 'engines', 'exports', 'files', 'license', 'name', 'private', 'type', 'version',
]);
strictEqual(manifest.name, '@userx/outcome-core');
ok(/^0\.\d+\.\d+-alpha\.\d+$/.test(manifest.version), 'Expected a pre-1.0 alpha version');
strictEqual(manifest.private, true, 'The alpha package must be private');
strictEqual(manifest.license, 'MIT');
strictEqual(manifest.type, 'module');
deepStrictEqual(manifest.engines, { node: '>=24' });
deepStrictEqual([...manifest.files].sort(), packageFiles);
deepStrictEqual(manifest.exports, { '.': { types: './dist/public.d.ts', import: './dist/public.js' } });

const compiler = join(root, 'node_modules', 'typescript');
const lock = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8'));
const installedVersion = JSON.parse(readFileSync(join(compiler, 'package.json'), 'utf8')).version;
strictEqual(installedVersion, lock.packages['node_modules/typescript'].version, 'Run npm ci for the pinned compiler');

const temp = mkdtempSync(join(tmpdir(), 'userx-private-pack-'));
try {
  const staging = join(temp, 'package');
  mkdirSync(staging);
  for (const [name, file] of [['LICENSE', 'LICENSE'], ['README.md', 'README.package.md']]) {
    const text = readFileSync(join(source, file), 'utf8').replace(/\r\n/g, '\n');
    writeFileSync(join(staging, name), text);
  }
  writeFileSync(join(staging, 'package.json'), JSON.stringify(manifest, null, 2) + '\n');
  execFileSync(process.execPath, [
    join(compiler, 'bin', 'tsc'),
    '-p', join(source, 'tsconfig.package.json'), '--outDir', join(staging, 'dist'),
  ], { stdio: 'inherit' });

  const [pack] = JSON.parse(execFileSync(process.execPath, [
    npm, 'pack', '--offline', '--ignore-scripts', '--json', '--pack-destination', temp,
  ], { cwd: staging, encoding: 'utf8' }));
  strictEqual(pack.name, manifest.name);
  strictEqual(pack.version, manifest.version);
  strictEqual(pack.filename, `userx-outcome-core-${manifest.version}.tgz`);
  deepStrictEqual(pack.files.map(file => file.path).sort(), allowed);

  const archive = join(temp, pack.filename);
  // A drive-qualified path can look like a remote archive to GNU tar.
  const tar = (flags, ...members) => execFileSync('tar', [flags, pack.filename, ...members], { cwd: temp });
  const entries = flags => tar(flags).toString('utf8').trim().split(/\r?\n/);
  deepStrictEqual(entries('-tzf').sort(), allowed.map(path => 'package/' + path));
  ok(entries('-tvzf').every(entry => entry.startsWith('-')), 'The archive must contain regular files only');
  for (const path of allowed) {
    const packed = tar('-xOzf', 'package/' + path);
    ok(packed.equals(readFileSync(join(staging, path))), 'Packed bytes differ for ' + path);
  }
  const artifact = readFileSync(archive);
  strictEqual(artifact.length, pack.size);
  strictEqual('sha512-' + createHash('sha512').update(artifact).digest('base64'), pack.integrity);

  mkdirSync(output, { recursive: true });
  const destination = join(output, pack.filename);
  try {
    copyFileSync(archive, destination, constants.COPYFILE_EXCL);
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    ok(readFileSync(destination).equals(artifact), 'Archive bytes changed for this alpha version');
  }
  console.log(JSON.stringify({
    archive: destination, name: pack.name, version: pack.version, bytes: pack.size,
    unpackedBytes: pack.unpackedSize, sha256: createHash('sha256').update(artifact).digest('hex'),
    integrity: pack.integrity, files: allowed,
  }, null, 2));
} finally {
  rmSync(temp, { recursive: true, force: true });
}
