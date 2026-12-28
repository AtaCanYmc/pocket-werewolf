// Exercise the archives from a consumer that cannot resolve workspace links.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, isAbsolute, join, relative, sep } from 'node:path';

const root = realpathSync(process.cwd());
const temp = realpathSync(mkdtempSync(join(tmpdir(), 'werewolf SDK köy-')));
const project = join(temp, 'clean project');
const fixture = join(temp, 'server fixture');
const sdk = JSON.parse(readFileSync('packages/sdk/package.json', 'utf8'));
const env = {
  PATH: process.env.PATH.split(delimiter).filter(dir => !dir.startsWith(root)).join(delimiter),
  SystemRoot: process.env.SystemRoot,
  HOME: temp, USERPROFILE: temp, TEMP: temp, TMP: temp, TMPDIR: temp,
  npm_config_cache: join(temp, 'cache')
};

function run(cwd, program, ...args) {
  return execFileSync(process.execPath, [program, ...args], { cwd, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
}

function npm(cwd, ...args) {
  return run(cwd, process.env.npm_execpath, ...args, '--offline', '--silent', '--no-audit', '--no-fund');
}

try {
  const fromRoot = relative(root, temp);
  assert(isAbsolute(fromRoot) || fromRoot.startsWith('..' + sep), 'Choose a temporary directory outside the checkout');
  assert.equal(sdk.private, true);
  assert.deepEqual(Object.keys(sdk.dependencies ?? {}), [], 'The pilot must install without runtime dependencies');
  assert.equal(sdk.engines.node, JSON.parse(readFileSync('package.json', 'utf8')).engines.node);
  const pack = ['pack', '--workspace', sdk.name, '--pack-destination', temp, '--json'];
  const [preview] = JSON.parse(npm(root, ...pack, '--dry-run'));
  const [archive] = JSON.parse(npm(root, ...pack));
  for (const result of [preview, archive]) {
    assert.equal(result.id, sdk.name + '@' + sdk.version);
    assert.deepEqual(result.files.map(file => file.path).sort(),
      ['README.md', 'dist/LICENSE', 'dist/index.d.ts', 'dist/index.js', 'package.json']);
  }

  // Exercise a real SemVer edge and a module-relative asset without adding either to the SDK.
  mkdirSync(fixture);
  writeFileSync(join(fixture, 'package.json'), JSON.stringify({
    name: 'dx01-asset-probe', version: '0.0.0', private: true, type: 'module',
    exports: './index.js', dependencies: { [sdk.name]: sdk.version }
  }));
  writeFileSync(join(fixture, 'probe.sql'), 'select 1;');
  writeFileSync(join(fixture, 'index.js'), `
    import { readFileSync } from 'node:fs'
    export { sdkVersion } from '${sdk.name}'
    export const sql = readFileSync(new URL('./probe.sql', import.meta.url), 'utf8')
  `);
  const [probe] = JSON.parse(npm(fixture, 'pack', '--pack-destination', temp, '--json', '--ignore-scripts'));

  mkdirSync(project);
  writeFileSync(join(project, 'package.json'), '{"private":true,"type":"module"}');
  npm(project, 'install', '--ignore-scripts', join(temp, archive.filename), join(temp, probe.filename));
  npm(project, 'ci', '--ignore-scripts');
  const installed = join(project, 'node_modules', sdk.name);
  assert.equal(realpathSync(installed), installed);
  const manifest = JSON.parse(readFileSync(join(installed, 'package.json'), 'utf8'));
  assert.equal(manifest.private, true);
  assert.deepEqual(Object.keys(manifest.exports), ['.']);
  for (const hook of ['preinstall', 'install', 'postinstall', 'prepare']) {
    assert(!Object.hasOwn(manifest.scripts, hook), 'Unexpected lifecycle script ' + hook);
  }
  assert.equal(readFileSync(join(installed, 'dist/LICENSE'), 'utf8'), readFileSync('LICENSE', 'utf8'));

  writeFileSync(join(project, 'consumer.mts'), `
    import { sdkVersion } from '${sdk.name}'
    const version: string = sdkVersion
    // @ts-expect-error The consumer must receive a string declaration even with no ambient types.
    const invalid: number = sdkVersion
  `);
  writeFileSync(join(project, 'tsconfig.json'), JSON.stringify({
    compilerOptions: { strict: true, module: 'NodeNext', types: [], noEmit: true }
  }));
  // Use only the pinned standalone compiler. No project aliases, workspace modules or global @types.
  const compiler = join(temp, 'compiler');
  cpSync(join(root, 'node_modules/typescript'), compiler, { recursive: true });
  run(project, join(compiler, 'bin/tsc'), '--project', '.');

  writeFileSync(join(project, 'check.mjs'), `
    import assert from 'node:assert/strict'
    import { sdkVersion } from '${sdk.name}'
    import { sdkVersion as nestedVersion, sql } from 'dx01-asset-probe'
    assert.equal(sdkVersion, '${sdk.version}')
    assert.equal(nestedVersion, sdkVersion)
    assert.equal(sql, 'select 1;')
    await assert.rejects(import('${sdk.name}/dist/index.js'), { code: 'ERR_PACKAGE_PATH_NOT_EXPORTED' })
  `);
  const permission = process.allowedNodeEnvironmentFlags.has('--permission') ? '--permission' : '--experimental-permission';
  run(temp, permission, '--allow-fs-read=' + project, join(project, 'check.mjs'));
  npm(project, 'uninstall', '--ignore-scripts', sdk.name, probe.name);
  assert.throws(() => realpathSync(installed), { code: 'ENOENT' });
  console.log(`${archive.id} verified outside the checkout (${archive.entryCount} files, ${archive.size} bytes).`);
} finally {
  rmSync(temp, { recursive: true, force: true });
}
