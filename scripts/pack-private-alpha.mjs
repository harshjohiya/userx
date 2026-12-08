import { deepStrictEqual, ok, strictEqual } from 'node:assert';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const source = join(root, 'packages', 'outcome-core');
const output = join(root, '.artifacts', 'private-alpha');
const allowed = ['dist/index.d.ts', 'dist/index.js', 'package.json'];
const npm = process.env.npm_execpath;
ok(npm, 'Run npm run pack:private-alpha');

const manifest = JSON.parse(readFileSync(join(source, 'package.json'), 'utf8'));
strictEqual(manifest.private, true, 'The alpha package must be private');
for (const field of ['dependencies', 'optionalDependencies', 'peerDependencies', 'bundleDependencies',
  'bundledDependencies', 'devDependencies', 'scripts', 'bin']) {
  ok(!(field in manifest), 'Unexpected manifest field: ' + field);
}
deepStrictEqual(manifest.exports, { '.': { types: './dist/index.d.ts', import: './dist/index.js' } });

const temp = mkdtempSync(join(tmpdir(), 'userx-private-pack-'));
try {
  const staging = join(temp, 'package');
  mkdirSync(staging);
  writeFileSync(join(staging, 'package.json'), JSON.stringify(manifest, null, 2) + '\n');
  execFileSync(process.execPath, [
    join(root, 'node_modules', 'typescript', 'bin', 'tsc'),
    '-p', join(source, 'tsconfig.package.json'), '--outDir', join(staging, 'dist'),
  ], { stdio: 'inherit' });

  const [pack] = JSON.parse(execFileSync(process.execPath, [
    npm, 'pack', '--offline', '--ignore-scripts', '--json', '--pack-destination', temp,
  ], { cwd: staging, encoding: 'utf8' }));
  strictEqual(pack.filename, basename(pack.filename));
  deepStrictEqual(pack.files.map(file => file.path).sort(), allowed);

  const archive = join(temp, pack.filename);
  const tar = (...args) => execFileSync('tar', [...args, archive], { encoding: 'utf8' }).trim().split(/\r?\n/);
  deepStrictEqual(tar('-tzf').sort(), allowed.map(path => 'package/' + path));
  ok(tar('-tvzf').every(entry => entry.startsWith('-')), 'The archive must contain regular files only');
  for (const path of allowed) {
    const packed = execFileSync('tar', ['-xOzf', archive, 'package/' + path]);
    ok(packed.equals(readFileSync(join(staging, path))), 'Packed bytes differ for ' + path);
  }
  const artifact = readFileSync(archive);
  strictEqual(artifact.length, pack.size);
  strictEqual('sha512-' + createHash('sha512').update(artifact).digest('base64'), pack.integrity);

  mkdirSync(output, { recursive: true });
  const destination = join(output, pack.filename);
  copyFileSync(archive, destination);
  console.log(JSON.stringify({
    archive: destination, name: pack.name, version: pack.version, bytes: pack.size,
    unpackedBytes: pack.unpackedSize, integrity: pack.integrity, files: allowed,
  }, null, 2));
} finally {
  rmSync(temp, { recursive: true, force: true });
}
